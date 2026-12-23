import { ExportError, readExport, type TikTokData } from './parse';

export type WorkerReply = { ok: true; data: TikTokData } | { ok: false; message: string };

self.onmessage = async (e: MessageEvent<File>) => {
  let reply: WorkerReply;
  try {
    reply = { ok: true, data: readExport(e.data.name, new Uint8Array(await e.data.arrayBuffer())) };
  } catch (err) {
    reply = {
      ok: false,
      message: err instanceof ExportError ? err.message : 'This file could not be opened. Choose the .zip or .json file exactly as TikTok sent it.',
    };
  }
  self.postMessage(reply);
};
