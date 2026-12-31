// Read only the pinned BioAtlas edition, locally. No network request contains
// file bytes, filenames, answers or study progress.
(() => {
  "use strict";
  const edition = {"version": "2.0", "html": {"bytes": 42549373, "sha256": "54700d5538b6d03f0f7f6c8ded9bb4b75c0dbc682f3a632b90b075e93948e566"}, "zip": {"bytes": 27250955, "sha256": "a274ae96ea87998e38cb10c906d25222d3c654625fc8bd2b6e6bd20cf6b31975"}, "diagramCsp": "sha256-XdHkOJF9lt9V3FfnZw1JzW1uXh8tXgRReW6TS4C2SwE="};
  const el = id => document.getElementById(id);
  const picker = el("filePicker"), button = el("pickCourse"), note = el("entryStatus");
  const decoder = new TextDecoder("utf-8", {fatal:true});
  const storageName = "BioAtlas.Pages.edition";
  const status = (message, failed=false)=>{
    note.hidden = !message;
    note.classList.toggle("error", failed);
    note.textContent = message;
  };

  function savedFile(operation, file) {
    return new Promise((resolve,reject)=>{
      const request = indexedDB.open(storageName, 1);
      request.onupgradeneeded = ()=>request.result.createObjectStore("file");
      request.onerror = request.onblocked = ()=>reject(Error("storage"));
      request.onsuccess = ()=>{
        const db = request.result;
        db.onversionchange = ()=>db.close();
        try {
          const tx = db.transaction("file", operation==="get" ? "readonly" : "readwrite");
          const store = tx.objectStore("file");
          const job = operation==="save" ? store.put(file,"course") :
            operation==="remove" ? store.delete("course") : store.get("course");
          tx.oncomplete = ()=>{db.close();resolve(job.result)};
          tx.onabort = ()=>{db.close();reject(Error("storage"))};
        } catch (error) {db.close();reject(error)}
      };
    });
  }

  function requireEdition(ok) {
    if (!ok) throw Error("edition");
  }
  async function verify(bytes, entry) {
    requireEdition(bytes.byteLength===entry.bytes);
    const digest = await crypto.subtle.digest("SHA-256",bytes);
    const hex = Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
    requireEdition(hex===entry.sha256);
  }
  async function readHTML(file) {
    requireEdition(file.size===edition.html.bytes||file.size===edition.zip.bytes);
    let bytes = await file.arrayBuffer();
    if (file.size===edition.zip.bytes) {
      // Validate the entire release before reading its first, known DEFLATE
      // member. There is no general-purpose archive extraction or disk write.
      await verify(bytes,edition.zip);
      const zip = new DataView(bytes);
      const nameLength = zip.getUint16(26,true);
      const start = 30 + nameLength + zip.getUint16(28,true);
      const end = start + zip.getUint32(18,true);
      requireEdition(zip.getUint32(0,true)===0x04034b50 && zip.getUint16(8,true)===8 &&
        zip.getUint32(22,true)===edition.html.bytes &&
        decoder.decode(new Uint8Array(bytes,30,nameLength))==="BioAtlas-2.0/BioAtlas.html");
      try {
        const stream = file.slice(start,end).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        bytes = await new Response(stream).arrayBuffer();
      } catch {throw Error("zip")}
    }
    await verify(bytes,edition.html);
    return new Uint8Array(bytes);
  }
  function segment(source, start, end) {
    const at = source.indexOf(start);
    const from = at + start.length, to = source.indexOf(end,from);
    requireEdition(at>=0&&to>from);
    return source.slice(from,to);
  }
  function readEdition(bytes) {
    // Read ASCII base64 sections without decoding the whole document to a
    // single wide string. Ignore the old shell and old progress code.
    const resources = new Map();
    let cursor = 0;
    while (cursor < bytes.length) {
      const tag = bytes.indexOf(60,cursor);
      if (tag < 0) break;
      cursor = tag + 1;
      if (bytes[cursor]!==115) continue;
      const close = bytes.indexOf(62,cursor);
      if (close<0 || close-cursor>160) continue;
      const head = decoder.decode(bytes.subarray(cursor,close));
      const item = head.match(/^script type="application\/octet-stream" id="bin-([a-z0-9]+)"$/);
      if (item) {
        const end = bytes.indexOf(60, close + 1);
        requireEdition(end>close);
        if (!["pdf","worker"].includes(item[1])) {
          const parts = [];
          for (let n=close+1; n<end; n+=65536) {
            parts.push(decoder.decode(bytes.subarray(n,Math.min(n+65536,end))));
          }
          resources.set(item[1], {parts, size:(end-close-1)*3/4});
        }
        cursor = end;
      }
      if (head==='script type="application/json" id="course-data"') {
        const end = bytes.indexOf(60,close+1);
        const json = decoder.decode(bytes.subarray(close+1,end));
        const course = JSON.parse(json);
        requireEdition(Object.keys(course.lessons).length===229 &&
          Object.keys(course.docs).every(id=>resources.has(id)) && resources.has("maple"));
        const scripts = decoder.decode(bytes.subarray(end));
        const figures = segment(scripts,"// diagrams\n","\n// materials\n") + "\n" +
          segment(scripts,"// Original artwork generators, scoped away from the reader.","\nhubEl.addEventListener('click',e=>{");
        return {resources,json,figures};
      }
    }
    throw Error("edition");
  }

  function loadScript(src) {
    return new Promise((resolve,reject)=>{
      const script = document.createElement("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.body.append(script);
    });
  }
  async function open(file, existing=false) {
    button.disabled = true;
    try {
      status("Checking your course file…");
      if (!window.isSecureContext || !window.crypto?.subtle) throw Error("browser");
      const {resources,json,figures} = readEdition(await readHTML(file));
      // This second pin is also enforced by script-src. Only the exact two
      // approved drawing modules from the verified local edition may run.
      const hash = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(figures));
      requireEdition("sha256-"+btoa(String.fromCharCode(...new Uint8Array(hash)))===edition.diagramCsp);
      let remembered = existing, failedSave = false;
      if (!existing && el("remember").checked) {
        try {await savedFile("save",file);remembered=true}
        catch {failedSave=true}
      }
      window.bioatlasEdition = {resources,remembered,remove:()=>savedFile("remove")};
      const holder = document.createElement("script");
      holder.id = "course-data";
      holder.type = "application/json";
      holder.textContent = json;
      const template = el("studyView");
      document.body.classList.remove("locked");
      document.body.replaceChildren(template.content,holder);
      await loadScript("study.js");
      const diagrams = document.createElement("script");
      diagrams.textContent = figures;
      document.body.append(diagrams);
      diagrams.remove();
      await loadScript("startup.js");
      if (failedSave) window.notice?.("Course opened for this tab only. Browser storage is unavailable.");
    } catch (error) {
      if (!button.isConnected) {
        document.body.textContent="The reader could not load. Check your connection and reload.";
        return;
      }
      if (existing) await savedFile("remove").catch(()=>{});
      const messages = {
        browser:"Open BioAtlas over HTTPS in a current browser.",
        zip:"Extract the ZIP on your device, then choose BioAtlas.html.",
        edition:"Choose the original BioAtlas-2.0.zip or BioAtlas.html. Other files cannot be opened."
      };
      status(messages[error.message]||"Could not read the course. Choose the file again.",true);
      button.disabled = false;
    }
  }

  el("infoButton").onclick = ()=>el("help").showModal();
  document.querySelector("#help .toolBtn").onclick = ()=>el("help").close();
  button.onclick = ()=>picker.click();
  picker.onchange = ()=>{
    const file = picker.files[0];
    picker.value = "";
    if (file && !button.disabled) open(file);
  };
  savedFile("get").then(file=>{
    if(file && !button.disabled)open(file,true);
  }).catch(()=>{
    el("remember").closest("label").hidden=true;
  });
})();
