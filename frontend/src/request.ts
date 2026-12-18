export async function request<T>(path = "", body?: object, method = body ? "POST" : "GET"): Promise<T> {
  const response = await fetch("http://127.0.0.1:8000/api/appeals" + path, {
    method,
    headers: { Authorization: "Bearer " + sessionStorage.getItem("access_token"),
      ...(body instanceof FormData ? {} : {"Content-Type": "application/json"}) },
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
  if (response.status === 401) throw Error("Сеанс истёк. Выйдите и войдите снова.");
  if (response.status === 409) throw Error("Обращение уже обработано. Обновите список.");
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw Error(typeof data?.detail === "string" ? data.detail : "Проверьте заполнение полей.");
  }
  return response.json();
}
