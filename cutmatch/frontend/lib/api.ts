
const BASE_URL = (

  process.env.NEXT_PUBLIC_API_URL ||

  "http://127.0.0.1:8000/api/v1"

).replace(/\/$/, "");


function getErrorMessage(data: unknown): string {

  if (typeof data === "string") {

    return data;

  }

  if (Array.isArray(data)) {

    return data.map(getErrorMessage).join(" ");

  }

  if (data && typeof data === "object") {

    return Object.entries(data)

      .map(([key, value]) => {

        const message = getErrorMessage(value);

        return key === "detail" || key === "message"

          ? message

          : `${key}: ${message}`;

      })

      .join(" ");

  }

  return "Ошибка выполнения запроса.";

}


async function getCsrfToken(): Promise<string> {

  const response = await fetch(

    `${BASE_URL}/auth/csrf/`,

    {

      method: "GET",

      credentials: "include",

      cache: "no-store",

    }

  );

  if (!response.ok) {

    throw new Error("Не удалось получить CSRF-токен.");

  }

  const data = await response.json();

  if (!data.csrfToken) {

    throw new Error("CSRF-токен отсутствует.");

  }

  return data.csrfToken;

}


export async function api<T = unknown>(

  path: string,

  options: RequestInit = {}

): Promise<T> {

  const method = (

    options.method || "GET"

  ).toUpperCase();

  const headers = new Headers(options.headers);

  headers.set("Accept", "application/json");


  const isFormData =

    typeof FormData !== "undefined" &&

    options.body instanceof FormData;


  if (isFormData) {

    headers.delete("Content-Type");

  } else if (

    options.body &&

    !headers.has("Content-Type")

  ) {

    headers.set(

      "Content-Type",

      "application/json"

    );

  }


  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {

    const token = await getCsrfToken();

    headers.set("X-CSRFToken", token);

  }


  const response = await fetch(

    `${BASE_URL}${path.startsWith("/") ? path : "/" + path}`,

    {

      ...options,

      method,

      headers,

      credentials: "include",

      cache: "no-store",

    }

  );


  if (response.status === 204) {

    return undefined as T;

  }


  const contentType =

    response.headers.get("content-type") || "";


  const data = contentType.includes("application/json")

    ? await response.json()

    : await response.text();


  if (!response.ok) {

    throw new Error(

      getErrorMessage(data) ||

      `HTTP ${response.status}`

    );

  }

  return data as T;

}
