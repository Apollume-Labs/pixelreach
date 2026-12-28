/** The part of a Worker that the queue needs. Tests pass a stand-in. */
export interface Port {
  postMessage: (message: unknown) => void;
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  terminate: () => void;
}

/**
 * Sends work to a worker one piece at a time. While it is busy only the newest request is kept,
 * so that dragging an object never builds up a queue of outdated work.
 */
export class LatestQueue<Input extends object, Result> {
  #port: Port;
  #running: Input | null = null;
  #waiting: Input | null = null;
  #id = 0;

  constructor(
    port: Port,
    onResult: (result: Result, input: Input) => void,
    onError: (message: string) => void,
  ) {
    this.#port = port;
    port.onmessage = ({ data }: MessageEvent<{ id: number; result: Result }>) => {
      if (this.#running) onResult(data.result, this.#running);
      this.#next();
    };
    port.onerror = (event) => {
      onError(event.message);
      this.#next();
    };
  }

  push(input: Input): void {
    this.#waiting = input;
    if (!this.#running) this.#next();
  }

  close(): void {
    this.#port.terminate();
  }

  #next(): void {
    const input = this.#waiting;
    this.#waiting = null;
    this.#running = input;
    if (input) this.#port.postMessage({ ...input, id: ++this.#id });
  }
}
