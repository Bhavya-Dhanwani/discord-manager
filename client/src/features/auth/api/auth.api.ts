import { send, type Session } from "@/shared/api/axiosClient";

export interface Credentials {
  name?: string;
  email: string;
  password: string;
}

export const signIn = (body: Credentials) => send<Session>("post", "/auth/login", body);
export const signUp = (body: Credentials) => send<Session>("post", "/auth/signup", body);
export const signOut = () => send("post", "/auth/logout");
