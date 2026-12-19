import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { getFirebaseApp } from "./app";

let instance: Auth | undefined;

/** Firebase Auth instance bound to the app singleton. */
export const getFirebaseAuth = (): Auth => {
  if (instance) return instance;
  const app = getFirebaseApp();
  const service = getAuth(app);
  if (import.meta.env.MODE === "v2") {
    if (app.options.projectId !== "demo-zenfolio-v2" || location.origin !== "http://127.0.0.1:5197")
      throw new Error("Invalid local Firebase context");
    connectAuthEmulator(service, "http://127.0.0.1:9099");
  }
  return instance = service;
};
