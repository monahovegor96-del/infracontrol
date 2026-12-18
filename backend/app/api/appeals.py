from datetime import datetime, timezone
from fastapi import Form, UploadFile, Response
from app.photos import photo_bytes
from app.models import Photo
from app.address import center, map_tile, resolve, search_addresses
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database import get_db
from app.models import Appeal, User, UserRole, AppealStatus

router = APIRouter(prefix="/api/appeals", tags=["Обращения"])

REGIONS = sorted("""
Москва|Санкт-Петербург|Севастополь|Еврейская автономная область|Ненецкий автономный округ|Ханты-Мансийский автономный округ — Югра|Чукотский автономный округ|Ямало-Ненецкий автономный округ
Республика Адыгея|Республика Алтай|Республика Башкортостан|Республика Бурятия|Республика Дагестан|Донецкая Народная Республика|Республика Ингушетия|Кабардино-Балкарская Республика|Республика Калмыкия|Карачаево-Черкесская Республика|Республика Карелия|Республика Коми|Республика Крым|Луганская Народная Республика|Республика Марий Эл|Республика Мордовия|Республика Саха (Якутия)|Республика Северная Осетия — Алания|Республика Татарстан|Республика Тыва|Удмуртская Республика|Республика Хакасия|Чеченская Республика|Чувашская Республика
Алтайский край|Забайкальский край|Камчатский край|Краснодарский край|Красноярский край|Пермский край|Приморский край|Ставропольский край|Хабаровский край
""".strip().replace("\n", "|").split("|") + [
    name + " область" for name in """
Амурская Архангельская Астраханская Белгородская Брянская Владимирская Волгоградская Вологодская Воронежская
Запорожская Ивановская Иркутская Калининградская Калужская Кемеровская Кировская Костромская Курганская Курская
Ленинградская Липецкая Магаданская Московская Мурманская Нижегородская Новгородская Новосибирская Омская Оренбургская Орловская
Пензенская Псковская Ростовская Рязанская Самарская Саратовская Сахалинская Свердловская Смоленская Тамбовская
Тверская Томская Тульская Тюменская Ульяновская Херсонская Челябинская Ярославская
""".split()
])

CATEGORIES = {
    "house": "ЖКХ", "street": "Дороги и тротуары", "bus": "Общественный транспорт",
    "park": "Благоустройство", "water": "Экология", "construction": "Строительство",
    "health": "Здравоохранение", "school": "Образование", "social": "Социальная защита",
    "safety": "Общественная безопасность", "shop": "Торговля и услуги", "other": "Ещё",
}


@router.get("/options")
def options():
    return {"regions": REGIONS, "categories": CATEGORIES}


def current_user(token: str = Depends(OAuth2PasswordBearer(tokenUrl="/api/auth/esia/mock")),
                 db: Session = Depends(get_db)):
    try:
        claims = jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm],
                            options={"require_exp": True})
        user = db.get(User, int(claims["sub"]))
    except (JWTError, ValueError, KeyError, TypeError):
        user = None
    if not user:
        raise HTTPException(401, "Войдите снова")
    user.session_region = claims.get("region")
    return user


class Point(BaseModel):
    region: str
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


router.add_api_route("/tiles/{z}/{x}/{y}.png", map_tile, methods=["GET"])


@router.get("/center")
def region_center(region: str, user: User = Depends(current_user)):
    if region not in REGIONS:
        raise HTTPException(422, "Выберите регион")
    return center(region)


class AddressQuery(BaseModel):
    region: str
    query: str = Field(min_length=3, max_length=200)
    model_config = ConfigDict(str_strip_whitespace=True)


@router.post("/search")
def search(data: AddressQuery, user: User = Depends(current_user)):
    if data.region not in REGIONS:
        raise HTTPException(422, "Выберите регион")
    return search_addresses(data.region, data.query)


@router.post("/address")
def address(point: Point, user: User = Depends(current_user)):
    if point.region not in REGIONS:
        raise HTTPException(422, "Выберите регион")
    return {"address": resolve(point.region, point.latitude, point.longitude)}


class Fields(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    region: str
    category: str
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=5000)

    @model_validator(mode="after")
    def check_options(self):
        if self.region not in REGIONS or self.category not in CATEGORIES.values():
            raise ValueError("Проверьте регион и категорию")
        return self


class Submission(Fields, Point):
    pass


@router.post("", status_code=201)
def submit(photo: UploadFile, payload: str = Form(), user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.role != UserRole.citizen:
        raise HTTPException(403, "Обращения могут создавать только граждане")
    try:
        data = Submission.model_validate_json(payload)
    except ValueError:
        raise HTTPException(422, "Проверьте поля обращения")
    image = Photo(content=photo_bytes(photo))
    address = resolve(data.region, data.latitude, data.longitude)
    db.add(image)
    db.flush()
    appeal = Appeal(photo_id=image.id, address=address, author_id=user.id, from_other=data.category == CATEGORIES["other"], **data.model_dump())
    db.add(appeal)
    db.flush()
    number = appeal.id
    db.commit()
    return {"id": number}


@router.get("")
def history(user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.role != UserRole.citizen:
        raise HTTPException(403, "Личная история доступна только гражданам")
    rows = db.query(Appeal).filter_by(author_id=user.id).order_by(Appeal.id.desc())
    return serialize(rows)


@router.get("/unread")
def unread(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return db.query(Appeal).filter_by(author_id=user.id, unread_reply=True).count()


@router.post("/{number}/read/{version}")
def read_reply(number: int, version: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    count = db.query(Appeal).filter_by(id=number, author_id=user.id, reply_photo_id=version).update(
        {Appeal.unread_reply: False})
    db.commit()
    return {"read": bool(count)}


@router.delete("/{number}")
def delete_appeal(number: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.role != UserRole.citizen:
        raise HTTPException(403, "Удалять обращения может только автор")
    row = db.query(Appeal).filter_by(id=number, author_id=user.id).with_for_update().first()
    if not row:
        raise HTTPException(404, "Обращение не найдено")
    photos = [key for key in (row.photo_id, row.reply_photo_id) if key is not None]
    db.delete(row)
    db.flush()
    if photos:
        db.query(Photo).filter(Photo.id.in_(photos)).delete(synchronize_session=False)
    db.commit()
    return {"id": number}


def awaiting_category(row):
    return row.from_other and row.category in ("Ещё", "Еще", "Другое")


def created_iso(row):
    # The existing timestamp column stores naive UTC values.
    return row.created_at.replace(tzinfo=timezone.utc).isoformat() if row.created_at else None


def serialize(rows):
    return [{"created_at": created_iso(row), "awaiting_category": awaiting_category(row),
             "department_replied_at": row.department_replied_at.isoformat() if row.department_replied_at else None, **{key: getattr(row, key) for key in
             ("id", "photo_id", "reply_photo_id", "title", "category", "region", "address", "latitude", "longitude", "description", "status", "reply", "department_reply", "unread_reply", "from_other")}}
            for row in rows]



def administrator(user: User = Depends(current_user)):
    if user.role != UserRole.admin:
        raise HTTPException(403, "Только для администратора")
    return user


@router.get("/review")
def queue(admin: User = Depends(administrator), db: Session = Depends(get_db)):
    return serialize(db.query(Appeal).order_by(Appeal.id.desc()))


class Update(Fields):
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    status: AppealStatus
    reply: str = Field(max_length=5000)


@router.put("/review/{number}")
def review(number: int, data: Update, admin: User = Depends(administrator),
           db: Session = Depends(get_db)):
    row = db.get(Appeal, number, with_for_update=True)
    if not row:
        raise HTTPException(404, "Обращение не найдено")
    if not awaiting_category(row):
        raise HTTPException(403, "Это обращение доступно только для просмотра")
    address = row.address
    if (data.latitude, data.longitude) != (row.latitude, row.longitude) or row.region != data.region:
        if data.latitude is None or data.longitude is None:
            raise HTTPException(422, "Укажите адрес на карте")
        address = resolve(data.region, data.latitude, data.longitude)
    if data.category != CATEGORIES["other"]:
        data.status = AppealStatus.in_progress
    if row.original_submission is None:
        row.original_submission = {**serialize([row])[0], "reviewer_id": admin.id}
    row.address = address
    for key, value in data.model_dump().items():
        setattr(row, key, value)
    db.commit()
    return serialize([row])[0]


def department_category(user: User = Depends(current_user)):
    if user.role != UserRole.employee or user.department not in CATEGORIES or user.department == "other":
        raise HTTPException(403, "Требуется сотрудник ведомства")
    if user.session_region not in REGIONS:
        raise HTTPException(403, "Войдите заново и выберите регион")
    return {"category": CATEGORIES[user.department], "region": user.session_region}


@router.get("/department")
def inbox(scope: dict = Depends(department_category), db: Session = Depends(get_db)):
    rows = db.query(Appeal).filter_by(**scope).order_by(Appeal.id.desc())
    return {**scope, "items": serialize(rows)}


@router.patch("/department/{number}")
def respond(number: int, status: AppealStatus = Form(), department_reply: str = Form("", max_length=5000),
            photo: UploadFile | None = None, scope: dict = Depends(department_category),
            db: Session = Depends(get_db)):
    row = db.query(Appeal).filter_by(id=number, **scope).with_for_update().first()
    if not row:
        raise HTTPException(404, "Обращение не найдено в вашем ведомстве")
    reply = department_reply.strip()
    if reply != (row.department_reply or "") or photo:
        if not reply or not photo:
            raise HTTPException(422, "Для ответа нужны текст и фотография")
        image = Photo(content=photo_bytes(photo))
        db.add(image)
        db.flush()
        previous = row.reply_photo_id
        row.reply_photo_id = image.id
        row.department_reply = reply
        row.department_replied_at = datetime.now(timezone.utc)
        row.unread_reply = True
        if previous:
            db.flush()
            db.query(Photo).filter_by(id=previous).delete()
    row.status = status
    db.commit()
    return serialize([row])[0]


@router.get("/{number}/photos/{photo_id}")
def download(number: int, photo_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    query = db.query(Appeal).filter_by(id=number)
    if user.role == UserRole.employee:
        query = query.filter_by(**department_category(user))
    elif user.role != UserRole.admin:
        query = query.filter_by(author_id=user.id)
    row = query.first()
    if not row or photo_id not in (row.photo_id, row.reply_photo_id):
        raise HTTPException(404, "Фото не найдено")
    return Response(db.get(Photo, photo_id).content, media_type="image/jpeg",
                    headers={"Cache-Control": "private, no-store"})


def reported(db):
    from sqlalchemy import func
    return db.query(Appeal).filter(
        Appeal.status == AppealStatus.completed,
        func.length(func.trim(Appeal.department_reply)) > 0,
    )


@router.get("/completed")
def completed(db: Session = Depends(get_db)):
    import re
    from sqlalchemy.orm import joinedload
    rows = reported(db).options(joinedload(Appeal.author)).order_by(Appeal.id.desc())
    result = []
    for row in rows:
        record = {key: getattr(row, key) for key in (
            "id", "category", "region", "latitude", "longitude", "status", "department_replied_at"
        )}
        record["created_at"] = created_iso(row)
        for field in ("title", "description", "address", "reply", "department_reply"):
            value = getattr(row, field)
            if value:
                for private in (row.author.full_name, row.author.email):
                    if private.strip():
                        value = re.sub(re.escape(private.strip()), "[скрыто]", value, flags=re.I)
            record[field] = value
        record["before"] = row.photo_id is not None
        record["after"] = row.reply_photo_id is not None
        result.append(record)
    return result


@router.get("/completed/{number}/image/{kind}")
def completed_photo(number: int, kind: str, db: Session = Depends(get_db)):
    row = reported(db).filter(Appeal.id == number).first()
    photo_id = row and {"before": row.photo_id, "after": row.reply_photo_id}.get(kind)
    if not photo_id:
        raise HTTPException(404, "Фото не найдено")
    return Response(db.get(Photo, photo_id).content, media_type="image/jpeg",
                    headers={"Cache-Control": "no-store"})
