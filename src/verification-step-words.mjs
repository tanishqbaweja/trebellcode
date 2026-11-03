// What a step of a verification plan checks, in the words a person reads on its rows and a check turn's model is given: a step's id
// is the planner's own (verification-planner.mjs), shown to no one. A command step names its command.
const STEP_WORDS={tests:"running the tests",behavioral:"trying the changed behavior",browser:"trying it in a browser","browser-runtime":"checking the browser's console and network",visual:"checking how it looks",review:"reviewing the changes",diagnostics:"checking the changed files for errors",integration:"checking the systems the change affects"};

export function verificationStepWords(step){
  return step?.kind==="command"?(step.command?"running "+step.command:"running a command"):STEP_WORDS[step?.kind]||"one more check";
}
