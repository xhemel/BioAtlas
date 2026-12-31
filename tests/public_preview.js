// A test-only script served by preview.py on loopback. Never included in docs/.
(() => {
  const root = document.documentElement;
  const check = (ok, step) => {
    if (!ok) throw new Error(step);
  };
  const get = id => document.getElementById(id);
  try {
    const mobile = location.search === "?narrow";
    check(window.isSecureContext && crypto.subtle, "secure-context");
    check((innerWidth <= 740) === mobile, "breakpoint");
    check(getComputedStyle(document.querySelector("header")).backgroundColor === "rgb(255, 255, 255)", "stylesheet");
    check(root.scrollWidth <= innerWidth + 1, "initial-width");
    check(get("pickCourse").offsetHeight >= 40, "file-button");
    check(!get("remember").checked && !get("course-data"), "no-course");
    get("infoButton").click();
    check(get("help").open, "help-open");
    get("help").querySelector("button").click();
    check(!get("help").open, "help-close");
    get("sampleDefine").click();
    check(!get("termMeaning").hidden && get("termMeaning").textContent.length > 0, "definition");
    const before = get("sampleWord").textContent;
    get("sampleSwap").click();
    check(get("termMeaning").hidden && get("sampleWord").textContent !== before, "shuffle");
    const answers = get("options").querySelectorAll("button");
    check(answers.length === 4, "answers");
    answers[0].click();
    check(get("options").querySelectorAll(".good").length === 1, "grading");
    check(Array.from(answers).every(b => b.disabled), "single-attempt");
    check(get("explain").textContent.trim().length > 20, "explanation");
    const prompt = get("prompt").textContent;
    get("another").click();
    check(get("prompt").textContent !== prompt && !get("explain").textContent, "next-question");
    check(localStorage.length === 0, "preview-progress");
    check(root.scrollWidth <= innerWidth + 1, "final-width");
    root.dataset.qa = "passed";
  } catch (error) {
    root.dataset.qa = error.message;
  }
})();
