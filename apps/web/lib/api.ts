export type ApiEnvelope<T> = {
  data?: T;
  error?: { code?: string; message?: string };
  message?: string;
};

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message);
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("cryptera-access-token");
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(path, { ...init, headers, cache: "no-store" });
  const body = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!response.ok) {
    throw new ApiError(
      body?.error?.message || body?.message || "The request could not be completed.",
      response.status,
      body?.error?.code,
    );
  }
  return (body?.data ?? body) as T;
}

export type RegistrationSettings = {
  registrationEnabled: boolean;
  opensAt: string | null;
  closesAt: string | null;
  emergencyClosed: boolean;
  maintenanceMode?: boolean;
  timezone?: string;
  closedMessage: string | null;
};

export type RegistrationField = {
  id?: string;
  fieldKey: string;
  label: string;
  fieldType: "TEXT" | "TEXTAREA" | "NUMBER" | "SELECT" | "CHECKBOX";
  required: boolean;
  active: boolean;
  options?: string[];
  placeholder?: string;
  displayOrder: number;
  validationRules?: Record<string, unknown>;
};

export type EventRow = {
  id: string;
  name: string;
  slug: string;
  category: string;
  category_slug?: string;
  description?: string;
  rules?: string;
  venue?: string;
  event_date?: string;
  start_time?: string;
  end_time?: string;
  registration_status?: "OPEN" | "CLOSED";
  archived?: number;
  capacity_limit?: number | null;
  capacity_unlimited?: number;
  price_paise?: number;
  available_seats?: number | null;
};

export type PackageRow = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  active?: number;
  version_id: string;
  version_number: number;
  price_paise: number;
  events?: Array<{ id: string; name: string; slug: string }>;
};

export type Participant = {
  id: string;
  cryptera_id?: string;
  crypteraId?: string;
  full_name?: string;
  fullName?: string;
  normalized_email?: string;
  normalizedEmail?: string;
  email?: string;
  mobile_number?: string;
  mobileNumber?: string;
};

export type OrderSummary = {
  id: string;
  orderNumber?: string;
  order_number?: string;
  status: string;
  totalPaise?: number;
  total_paise?: number;
  subtotalPaise?: number;
  subtotal_paise?: number;
  discountPaise?: number;
  discount_paise?: number;
};

export type ActiveQr = {
  id: string;
  account_id: string;
  display_label: string;
  upi_id?: string;
  account_holder_label: string;
  version_id: string;
  version_number: number;
  r2_object_key: string;
};

export const participantApi = {
  settings: () =>
    apiRequest<RegistrationSettings>("/api/public/registration-settings"),
  form: () =>
    apiRequest<{ fields: RegistrationField[] }>("/api/public/registration-form"),
  register: (payload: Record<string, unknown>) =>
    apiRequest<{ id: string; crypteraId: string }>("/api/public/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  events: (params?: { category?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.category) query.set("category", params.category);
    if (params?.search) query.set("search", params.search);
    return apiRequest<{ events: EventRow[] }>(
      `/api/public/events${query.size ? `?${query}` : ""}`,
    );
  },
  eventById: (id: string) => apiRequest<EventRow>(`/api/public/events/${id}`),
  packages: () =>
    apiRequest<{ packages: PackageRow[] }>("/api/public/packages"),
  packageById: (id: string) =>
    apiRequest<PackageRow>(`/api/public/packages/${id}`),
  previewOrder: (payload: Record<string, unknown>) =>
    apiRequest<{ subtotalPaise: number; discountPaise: number; totalPaise: number }>(
      "/api/public/orders/preview",
      { method: "POST", body: JSON.stringify(payload) },
    ),
  createOrder: (payload: Record<string, unknown>) =>
    apiRequest<OrderSummary & { items?: unknown[] }>("/api/public/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  order: (id: string) =>
    apiRequest<{ order: Record<string, unknown>; items: unknown[] }>(
      `/api/public/orders/${id}`,
    ),
  activeQr: () => apiRequest<{ qr: ActiveQr | null }>("/api/public/active-qr"),
  submitPayment: (payload: Record<string, unknown>) =>
    apiRequest<Record<string, unknown>>("/api/public/payment-submissions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  requestAccessCode: (email: string) =>
    apiRequest<{ verificationId: string; devCode?: string }>(
      "/api/public/email-verification/request",
      { method: "POST", body: JSON.stringify({ email, purpose: "ACCESS" }) },
    ),
  verifyAccessCode: (verificationId: string, code: string) =>
    apiRequest<{ verified: boolean; participantId: string; accessToken?: string }>(
      "/api/public/email-verification/verify",
      { method: "POST", body: JSON.stringify({ verificationId, code }) },
    ),
  participantMe: () =>
    apiRequest<Participant>("/api/public/participant/me"),
};
