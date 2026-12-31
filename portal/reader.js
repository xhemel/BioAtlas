// The course package is always local. Only the PDF.js runtime comes from Pages.
const localEdition = window.bioatlasEdition;
delete window.bioatlasEdition;
function packageBytes(id) {
  const value = localEdition.resources.get(id);
  if (!value) throw Error("Missing course resource.");
  const bytes = new Uint8Array(value.size);
  let at = 0;
  for (const part of value.parts) {
    const decoded = atob(part);
    for (let j = 0; j < decoded.length; ++j) bytes[at++] = decoded.charCodeAt(j);
  }
  return bytes.subarray(0,at);
}
const resource = id => id === "maple"
  ? URL.createObjectURL(new Blob([packageBytes(id)], {type:"image/png"}))
  : new URL("assets/" + id + ".mjs", location.href).href;
const sourceBytes = async id => packageBytes(id);
function downloadMaterial(id, doc) {
  downloadFile(new Blob([packageBytes(id)], {type:"application/pdf"}),doc.name);
}
function mountCourseStorage(box) {
  if (!localEdition.remembered) return;
  const panel = document.createElement("section");
  const forget = document.createElement("button");
  forget.className = "link forget";
  forget.textContent = "Forget course file on this device";
  const text = document.createElement("p");
  text.textContent = "Your study progress and original file will be kept.";
  forget.onclick = async () => {
    forget.disabled = true;
    try {
      await localEdition.remove();
      localEdition.remembered = false;
      forget.remove();
      text.textContent = "Course file removed. Choose it again the next time you open BioAtlas.";
    } catch {
      text.textContent = "Could not remove the saved course. Check browser storage and try again.";
      forget.disabled = false;
    }
  };
  panel.append(forget,text);
  box.append(panel);
}
