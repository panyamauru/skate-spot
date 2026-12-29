const fileInput = document.querySelector("#video-file");
const fileName = document.querySelector("#file-name");
const video = document.querySelector("#video-preview");
const placeholder = document.querySelector("#preview-placeholder");
const startInput = document.querySelector("#start-time");
const endInput = document.querySelector("#end-time");
const setStartButton = document.querySelector("#set-start");
const setEndButton = document.querySelector("#set-end");
const exportButton = document.querySelector("#export-button");
const downloadLink = document.querySelector("#download-link");
const statusMessage = document.querySelector("#editor-status");

let sourceUrl = null;
let downloadUrl = null;
let sourceFile = null;
let duration = 0;
let isExporting = false;

function showStatus(message, state = "") {
  statusMessage.textContent = message;
  statusMessage.dataset.state = state;
}

function trimRangeIsValid() {
  const start = Number(startInput.value);
  const end = Number(endInput.value);
  return Number.isFinite(start)
    && Number.isFinite(end)
    && start >= 0
    && end <= duration
    && end - start >= 0.05;
}

function canCaptureVideo() {
  return typeof MediaRecorder !== "undefined"
    && (typeof video.captureStream === "function" || typeof video.mozCaptureStream === "function");
}

function updateControls() {
  const hasVideo = Boolean(sourceFile && Number.isFinite(duration) && duration > 0);
  startInput.disabled = !hasVideo || isExporting;
  endInput.disabled = !hasVideo || isExporting;
  setStartButton.disabled = !hasVideo || isExporting;
  setEndButton.disabled = !hasVideo || isExporting;
  fileInput.disabled = isExporting;
  exportButton.disabled = !hasVideo || !trimRangeIsValid() || !canCaptureVideo() || isExporting;

  if (hasVideo && !canCaptureVideo()) {
    showStatus("This browser cannot export edited video. Try a current version of Chrome or Firefox.", "error");
  }
}

function clearDownload() {
  downloadLink.hidden = true;
  downloadLink.removeAttribute("href");
  if (downloadUrl) {
    URL.revokeObjectURL(downloadUrl);
    downloadUrl = null;
  }
}

function waitForSeek() {
  return new Promise((resolve, reject) => {
    const onSeeked = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("The video could not seek to that position."));
    };
    const cleanup = () => {
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    };
    video.addEventListener("seeked", onSeeked, { once: true });
    video.addEventListener("error", onError, { once: true });
  });
}

function chooseRecorderOptions() {
  if (typeof MediaRecorder.isTypeSupported !== "function") return undefined;
  const mimeType = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ].find((candidate) => MediaRecorder.isTypeSupported(candidate));
  return mimeType ? { mimeType } : undefined;
}

async function exportTrimmedVideo() {
  if (!trimRangeIsValid() || isExporting) return;

  clearDownload();
  isExporting = true;
  updateControls();
  showStatus("Preparing your clip…");

  let recorder;
  let stream;
  let endWatcher;
  let recordingFinished;

  try {
    const start = Number(startInput.value);
    const end = Number(endInput.value);
    const capture = video.captureStream || video.mozCaptureStream;
    stream = capture.call(video);
    recorder = new MediaRecorder(stream, chooseRecorderOptions());
    const chunks = [];
    recordingFinished = new Promise((resolve, reject) => {
      recorder.addEventListener("dataavailable", (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      });
      recorder.addEventListener("error", () => reject(new Error("The browser could not export this video.")), { once: true });
      recorder.addEventListener("stop", resolve, { once: true });
    });

    video.pause();
    if (Math.abs(video.currentTime - start) > 0.001) {
      const seekComplete = waitForSeek();
      video.currentTime = start;
      await seekComplete;
    }

    recorder.start(250);
    await video.play();
    showStatus("Recording the selected section…");
    const stopRecorder = () => {
      if (recorder.state === "recording") {
        video.pause();
        recorder.stop();
      }
    };
    endWatcher = window.setInterval(() => {
      if (video.currentTime >= end) stopRecorder();
    }, 40);

    await recordingFinished;
    const output = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
    if (output.size === 0) throw new Error("The export was empty. Try a different video or browser.");

    downloadUrl = URL.createObjectURL(output);
    const safeName = sourceFile.name
      .replace(/\.[^.]+$/, "")
      .replace(/[^\w-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "skate-clip";
    downloadLink.href = downloadUrl;
    downloadLink.download = `${safeName}-trimmed.webm`;
    downloadLink.hidden = false;
    showStatus("Your trimmed clip is ready to download.", "success");
  } catch (error) {
    if (recorder && recorder.state === "recording") recorder.stop();
    if (recordingFinished) await recordingFinished.catch(() => {});
    showStatus(error instanceof Error ? error.message : "The video could not be exported.", "error");
  } finally {
    if (endWatcher) window.clearInterval(endWatcher);
    if (stream) stream.getTracks().forEach((track) => track.stop());
    isExporting = false;
    updateControls();
  }
}

fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (!file) return;

  clearDownload();
  if (sourceUrl) URL.revokeObjectURL(sourceUrl);
  sourceFile = file;
  duration = 0;
  fileName.textContent = file.name;
  video.pause();
  video.removeAttribute("src");
  video.load();
  sourceUrl = URL.createObjectURL(file);
  video.src = sourceUrl;
  video.hidden = false;
  placeholder.hidden = true;
  startInput.value = "0";
  endInput.value = "0";
  showStatus("Loading video…");
  updateControls();
});

video.addEventListener("loadedmetadata", () => {
  duration = video.duration;
  if (!Number.isFinite(duration) || duration <= 0) {
    showStatus("This video does not have a usable duration.", "error");
    updateControls();
    return;
  }
  startInput.max = String(duration);
  endInput.max = String(duration);
  startInput.value = "0";
  endInput.value = (Math.floor(duration * 100) / 100).toFixed(2);
  showStatus(`Video ready · ${duration.toFixed(2)} seconds`);
  updateControls();
});

video.addEventListener("error", () => {
  duration = 0;
  showStatus("This video could not be opened. Try another video file.", "error");
  updateControls();
});

function handleTrimInput() {
  clearDownload();
  if (!trimRangeIsValid()) {
    showStatus("Choose an end time after the start and within the video.", "error");
  } else {
    showStatus("Trim range updated.");
  }
  updateControls();
}

startInput.addEventListener("input", handleTrimInput);
endInput.addEventListener("input", handleTrimInput);
setStartButton.addEventListener("click", () => {
  startInput.value = video.currentTime.toFixed(2);
  handleTrimInput();
});
setEndButton.addEventListener("click", () => {
  endInput.value = video.currentTime.toFixed(2);
  handleTrimInput();
});
exportButton.addEventListener("click", exportTrimmedVideo);

window.addEventListener("beforeunload", () => {
  if (sourceUrl) URL.revokeObjectURL(sourceUrl);
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
});
