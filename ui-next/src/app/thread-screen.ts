// A thread's screen (screens/ThreadScreen.tsx), its conversation and its composer with their lists, Markdown's loader and the composer's
// parts, is code of its own outside the app's first load (PERF-BUDGET-01). The app starts loading it as it boots, as it does the Markdown
// renderer (PERF-P7), and the thread's route waits for it only when a thread opens before it is in.

/** Loads the thread's screen; every call after the first is given the same module. */
export const loadThreadScreen = () => import("../screens/ThreadScreen");
