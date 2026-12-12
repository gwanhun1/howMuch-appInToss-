import { createWorker, PSM } from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import corePath from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import korean from "@tesseract.js-data/kor/4.0.0_best_int/kor.traineddata.gz?url";

export async function readPhoto(file: File, signal: AbortSignal) {
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(2, 2000 / Math.max(image.width, image.height));
  canvas.width = image.width * scale;
  canvas.height = image.height * scale;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  signal.throwIfAborted();
  const worker = await createWorker("kor", 1, {
    workerPath, corePath, langPath: korean.slice(0, korean.lastIndexOf("/")), cacheMethod: "none",
  });
  const stop = () => void worker.terminate();
  try {
    signal.throwIfAborted();
    signal.addEventListener("abort", stop);
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
    return (await worker.recognize(canvas)).data.text;
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
