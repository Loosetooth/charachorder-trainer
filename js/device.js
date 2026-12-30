// Reads the layout from the device over Web Serial. Only read commands are sent.
import { checkLayout } from "./layout.js";

const VENDORS = [0x239a, 0x303a]; // CharaChorder One (Adafruit chip) and later models (Espressif)

export const supported = () => "serial" in navigator;

export async function readDevice(onProgress) {
  const port = await navigator.serial.requestPort({ filters: VENDORS.map((usbVendorId) => ({ usbVendorId })) });
  await port.open({ baudRate: 115200 });
  const reader = port.readable.getReader();
  const writer = port.writable.getWriter();
  const decoder = new TextDecoder();
  let buffer = "";

  async function send(command) {
    await writer.write(new TextEncoder().encode(`${command}\r\n`));
    const timer = setTimeout(() => reader.cancel().catch(() => {}), 4000);
    try {
      while (!buffer.includes("\n")) {
        const { value, done } = await reader.read();
        if (done) throw new Error("The device stopped answering. Unplug it, plug it back in and try again.");
        buffer += decoder.decode(value, { stream: true });
      }
    } finally {
      clearTimeout(timer);
    }
    const end = buffer.indexOf("\n");
    const line = buffer.slice(0, end).trim();
    buffer = buffer.slice(end + 1);
    if (!line.startsWith(command)) throw new Error(`Unexpected answer from the device: ${line}`);
    return line.slice(command.length).trim().split(" ");
  }

  try {
    const model = (await send("ID"))[1];
    if (!["ONE", "TWO", "M4G"].includes(model)) throw new Error(`This trainer draws the CharaChorder One; found "${model}".`);
    const [version] = await send("VERSION");
    const [chording, status] = await send("VAR B1 31");
    const layout = [];
    for (let layer = 1; layer <= 3; layer++) {
      const keys = [];
      for (let i = 0; i < 90; i++) {
        const [action, failed] = await send(`VAR B3 A${layer} ${i}`);
        if (failed !== "0") throw new Error(`Could not read key ${i} of layer ${layer}.`);
        keys.push(Number(action));
        onProgress(((layer - 1) * 90 + i + 1) / 270);
      }
      layout.push(keys);
    }
    return { model, version, layout: checkLayout(layout), chording: status === "0" && chording === "1" };
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
    writer.releaseLock();
    await port.close().catch(() => {});
  }
}
