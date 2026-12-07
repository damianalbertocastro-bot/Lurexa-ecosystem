"use client";

import { AuthService } from "@lurexa/backend";

export async function teachAuthenticatedFetch(
  input: string,
  init: RequestInit = {}
): Promise<Response> {
  const user = AuthService.getCurrentUser();
  const token = user ? await user.getIdToken() : null;
  const headers = new Headers(init.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetch(input, { ...init, headers });
}
