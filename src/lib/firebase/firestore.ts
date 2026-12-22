import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { getFirebaseApp } from "./app";

let instance: Firestore | undefined;

/** Firestore instance bound to the app singleton. */
export const getFirebaseDb = (): Firestore => {
  if (instance) return instance;
  const app = getFirebaseApp();
  const service = getFirestore(app);
  if (import.meta.env.MODE === "v2") {
    if (app.options.projectId !== "demo-zenfolio-v2" || location.origin !== "http://127.0.0.1:5197")
      throw new Error("Invalid local Firebase context");
    connectFirestoreEmulator(service, "127.0.0.1", 8188);
  }
  return instance = service;
};
