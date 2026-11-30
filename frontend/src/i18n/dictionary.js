// Merges every file in ./dict/ . Each file is:  export default { ur: { "English text": "اردو" }, pa: { "English text": "پنجابی" } }
// Add new strings by creating / extending a file there - nothing else to register.
const files = import.meta.glob("./dict/*.js", { eager: true });
const DICT = { ur: {}, pa: {} };
for (const mod of Object.values(files)) {
  const d = mod.default || {};
  Object.assign(DICT.ur, d.ur);
  Object.assign(DICT.pa, d.pa);
}
export default DICT;
