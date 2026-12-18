const format = new Intl.DateTimeFormat("ru-RU", {
  day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit",
});

export function ReplyDate({value}: {value:string|null}) {
  if (!value) return <small className="reply-date">Дата ответа неизвестна</small>;
  return <time className="reply-date" dateTime={value}>Ответ от {format.format(new Date(value))}</time>;
}

export function CreatedDate({value}: {value:string|null}) {
  if (!value) return <small className="reply-date">Дата создания неизвестна</small>;
  return <time className="reply-date" dateTime={value}>Создано {format.format(new Date(value))}</time>;
}
