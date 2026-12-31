// Read only the pinned BioAtlas edition, locally. No network request contains
// file bytes, filenames, answers or study progress.
(() => {
  "use strict";
  const editions = [{"version":"3.0","html":{"bytes":54375494,"sha256":"15e945054dc6fcfa8b6edd1be13746587c26b31e35be855ae665d009da23543f"},"zip":{"bytes":28715553,"sha256":"cbbe3e1ed9b31d99771fbbce3462e81969b352833a8ba0d0043c6743aae0720d"}},{"version":"2.0","html":{"bytes":42549373,"sha256":"54700d5538b6d03f0f7f6c8ded9bb4b75c0dbc682f3a632b90b075e93948e566"},"zip":{"bytes":27250955,"sha256":"a274ae96ea87998e38cb10c906d25222d3c654625fc8bd2b6e6bd20cf6b31975"},"diagramCsp":"sha256-XdHkOJF9lt9V3FfnZw1JzW1uXh8tXgRReW6TS4C2SwE="}];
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
    const edition = editions.find(item=>file.size===item.html.bytes||file.size===item.zip.bytes);
    requireEdition(edition);
    const original = await file.arrayBuffer();
    let bytes = original;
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
        decoder.decode(new Uint8Array(bytes,30,nameLength))==="BioAtlas-"+edition.version+"/BioAtlas.html");
      try {
        const stream = file.slice(start,end).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        bytes = await new Response(stream).arrayBuffer();
      } catch {throw Error("zip")}
    }
    await verify(bytes,edition.html);
    return {bytes:new Uint8Array(bytes),edition,original};
  }
  function segment(source, start, end) {
    const at = source.indexOf(start);
    const from = at + start.length, to = source.indexOf(end,from);
    requireEdition(at>=0&&to>from);
    return source.slice(from,to);
  }
  function readEdition(bytes, legacy) {
    // Read ASCII base64 sections without decoding the whole document to a
    // single wide string. The active reader code always comes from Pages.
    const resources = new Map();
    let cursor = 0, shell;
    while (cursor < bytes.length) {
      const tag = bytes.indexOf(60,cursor);
      if (tag < 0) break;
      cursor = tag + 1;
      if (bytes[cursor]!==115) continue;
      const close = bytes.indexOf(62,cursor);
      if (close<0 || close-cursor>160) continue;
      const head = decoder.decode(bytes.subarray(cursor,close));
      if (!shell && head.startsWith("script ")) {
        const prefix = decoder.decode(bytes.subarray(0,tag));
        const css = segment(prefix,"<style>","</style>");
        const body = prefix.slice(prefix.indexOf("<body>")+6);
        requireEdition(prefix.includes("<body>")&&!/<script\b/i.test(body));
        shell = {body,css};
      }
      const item = head.match(/^script type="application\/octet-stream" id="bin-([A-Za-z0-9_.-]+)"$/);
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
        requireEdition(shell && course.lessons && Object.keys(course.docs||{}).every(id=>resources.has(id)));
        if (!legacy) {
          requireEdition(course.platform && course.platform.modules);
          return {resources,json,shell};
        }
        requireEdition(resources.has("maple"));
        const scripts = decoder.decode(bytes.subarray(end));
        const figures = segment(scripts,"// diagrams\n","\n// materials\n") + "\n" +
          segment(scripts,"// Original artwork generators, scoped away from the reader.","\nhubEl.addEventListener('click',e=>{");
        return {resources,json,figures,shell};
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
  function mountChoice(box) {
    const panel = document.createElement("section");
    panel.className = "editionChoice";
    const link = document.createElement("a");
    link.href = "?choose=1";
    link.className = "link forget";
    link.textContent = "Open another edition";
    const text = document.createElement("p");
    text.textContent = "3.0 copies 2.0 progress on first use. Each edition then saves separately.";
    panel.append(link,text);
    box.append(panel);
  }
  async function open(file, existing=false) {
    button.disabled = true;
    try {
      status("Checking your course file…");
      if (!window.isSecureContext || !window.crypto?.subtle) throw Error("browser");
      const {bytes,edition,original} = await readHTML(file);
      const archived = edition.version==="2.0";
      const {resources,json,figures,shell} = readEdition(bytes,archived);
      if (archived) {
        // Both the release digest and CSP restrict the archived drawing code.
        const hash = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(figures));
        requireEdition("sha256-"+btoa(String.fromCharCode(...new Uint8Array(hash)))===edition.diagramCsp);
      }
      let remembered = existing, failedSave = false;
      if (!existing && el("remember").checked) {
        // In some WebKit contexts IndexedDB cannot persist a file handle.
        // Keep only verified bytes. Never store the user's local filename.
        try {await savedFile("save",original);remembered=true}
        catch {failedSave=true}
      }
      window.bioatlasEdition = {resources,remembered,remove:()=>savedFile("remove"),mount:mountChoice};
      if (location.search) history.replaceState(null,"",location.pathname+location.hash);
      const holder = document.createElement("script");
      holder.id = "course-data";
      holder.type = "application/json";
      holder.textContent = json;
      const template = document.createElement("template");
      template.innerHTML = shell.body;
      if (archived) {
        const style = document.createElement("style");
        style.textContent = shell.css;
        document.querySelector('link[href="base.css"]').replaceWith(style);
      }
      document.body.classList.remove("locked");
      document.body.replaceChildren(template.content,holder);
      if (archived) {
        await loadScript("archived.js");
        const diagrams = document.createElement("script");
        diagrams.textContent = figures;
        document.body.append(diagrams);
        diagrams.remove();
        await loadScript("startup.js");
        const box = el("transfer");
        if (box) new MutationObserver(()=>{
          if (box.open && !box.querySelector(".editionChoice")) mountChoice(box);
        }).observe(box,{attributes:true,attributeFilter:["open"]});
      } else {
        await loadScript("reader.js");
        await loadScript("study.js");
      }
      requireEdition(document.body.dataset.ready==="true");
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
        edition:"Choose an original BioAtlas 3.0 or 2.0 ZIP or the BioAtlas.html inside it."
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
    if (!file || button.disabled || new URLSearchParams(location.search).has("choose")) return;
    // Existing 2.0 installations can still hold a File or Blob.
    open(file instanceof ArrayBuffer ? new Blob([file]) : file,true);
  }).catch(()=>{
    el("remember").closest("label").hidden=true;
  });
})();
