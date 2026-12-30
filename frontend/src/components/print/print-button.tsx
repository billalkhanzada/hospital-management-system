"use client";
import { Button } from "@/components/ui/button";

// The browser's print window can also save the page as a PDF.
export const PrintButton = () => <Button onClick={() => window.print()}>Print or save as PDF</Button>;
