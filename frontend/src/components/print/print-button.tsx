"use client";
import { Printer } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";

// The browser's print window can also save the page as a PDF.
export const PrintButton = () => <Button onClick={() => window.print()}><Printer className="size-4" aria-hidden /> Print or save as PDF</Button>;
