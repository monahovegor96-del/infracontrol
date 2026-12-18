from io import BytesIO
from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps


def photo_bytes(upload: UploadFile):
    limit = 10 * 1024 * 1024
    data = upload.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, "Фото должно быть не больше 10 МБ")
    try:
        with Image.open(BytesIO(data), formats=["JPEG", "PNG", "WEBP"]) as image:
            if image.width * image.height > 32_000_000 or getattr(image, "is_animated", False):
                raise ValueError()
            image.thumbnail((2000, 2000))
            clean = ImageOps.exif_transpose(image).convert("RGB")
            clean.info.clear()
            result = BytesIO()
            clean.save(result, "JPEG", quality=88)
            return result.getvalue()
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError):
        raise HTTPException(422, "Выберите фото JPEG, PNG или WebP до 32 Мп") from None
