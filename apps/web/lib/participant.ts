export type StoredParticipant = {
  id: string;
  crypteraId: string;
  fullName: string;
  email: string;
  mobileNumber?: string;
};

export type CartItem =
  | { itemType: "EVENT"; eventId: string; name: string; pricePaise: number }
  | { itemType: "PACKAGE"; packageId: string; name: string; pricePaise: number };

export function getStoredParticipant(): StoredParticipant | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(localStorage.getItem("cryptera-participant") || "null");
  } catch {
    return null;
  }
}

export function setStoredParticipant(participant: StoredParticipant) {
  localStorage.setItem("cryptera-participant", JSON.stringify(participant));
}

export function getCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem("cryptera-cart") || "[]");
  } catch {
    return [];
  }
}

export function setCart(items: CartItem[]) {
  localStorage.setItem("cryptera-cart", JSON.stringify(items));
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("cryptera-access-token");
}

export function setAccessToken(token: string) {
  localStorage.setItem("cryptera-access-token", token);
}

export function clearAccessToken() {
  localStorage.removeItem("cryptera-access-token");
}

export async function readApi<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      body?.error?.message || body?.message || body?.error || "The request could not be completed.";
    throw new Error(message);
  }
  return (body?.data ?? body) as T;
}
