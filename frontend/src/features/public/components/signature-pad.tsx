"use client";
import { useField } from "formik";
import { useRef, type PointerEvent } from "react";
import { FieldMessage } from "@/components/forms/fields";
import { Button } from "@/components/ui/button";
import { useText } from "@/i18n/use-text";

const SIZE = { width: 640, height: 200 };

// A box to sign with a finger, pen or mouse. The drawing is saved as a picture.
export function SignaturePad({ name }: { name: string }) {
  const { say } = useText();
  const [field, meta, helpers] = useField<string>(name);
  const canvas = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);

  const point = (event: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const box = event.currentTarget.getBoundingClientRect();
    return [((event.clientX - box.left) / box.width) * SIZE.width, ((event.clientY - box.top) / box.height) * SIZE.height];
  };
  const start = (event: PointerEvent<HTMLCanvasElement>): void => {
    const pen = event.currentTarget.getContext("2d");
    if (!pen) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    isDrawing.current = true;
    Object.assign(pen, { lineWidth: 3, lineCap: "round", lineJoin: "round", strokeStyle: "#14222b" });
    pen.beginPath();
    pen.moveTo(...point(event));
  };
  const move = (event: PointerEvent<HTMLCanvasElement>): void => {
    const pen = event.currentTarget.getContext("2d");
    if (!isDrawing.current || !pen) return;
    pen.lineTo(...point(event));
    pen.stroke();
  };
  const finish = (event: PointerEvent<HTMLCanvasElement>): void => {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    void helpers.setValue(event.currentTarget.toDataURL("image/png"));
  };
  const clear = (): void => { canvas.current?.getContext("2d")?.clearRect(0, 0, SIZE.width, SIZE.height); void helpers.setValue(""); };
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{say("Signature")} <span className="text-bad" aria-hidden>*</span></legend>
      <canvas ref={canvas} {...SIZE} role="img" aria-label={say("Sign in this box")} onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} className="w-full touch-none rounded-control border border-line-strong bg-white" />
      <div className="mt-1 flex items-center justify-between gap-3"><p className="text-[0.8125rem] text-ink-faint">{say("Sign with your finger or mouse")}</p>{field.value && <Button size="sm" variant="quiet" onClick={clear}>Clear signature</Button>}</div>
      <FieldMessage>{meta.touched ? meta.error : null}</FieldMessage>
    </fieldset>
  );
}
