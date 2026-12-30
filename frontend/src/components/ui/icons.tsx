"use client";
// The one place that chooses icons. All are simple line drawings, and small signs have a stronger line.
import {
  ArrowSquareOut, Bell as BellBase, Buildings, CalendarDots, CaretDown, CaretLeft, CaretRight, ChartBar, ChatCircleDots, Check as CheckBase, CheckCircle, CircleNotch, ClipboardText, CloudSlash, DotsThree,
  Flask, GearSix, Globe as GlobeBase, Info as InfoBase, List, ListChecks as ListChecksBase, Lock as LockBase, MagnifyingGlass, Package as PackageBase, PaintBrushBroad, PhoneCall as PhoneCallBase, Pill as PillBase,
   Receipt as ReceiptBase, SidebarSimple, SquaresFour, Star as StarBase, Stethoscope as StethoscopeBase, Trash, UploadSimple, User, UsersThree, Warning, X as XBase, XCircle,
  type Icon, type IconProps, type IconWeight,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";

export type AppIcon = (props: IconProps) => ReactNode;

const drawn = (Shape: Icon, weight: IconWeight): AppIcon => {
  const Drawn: AppIcon = (props) => <Shape weight={weight} {...props} />;
  return Drawn;
};
const sign = (shape: Icon): AppIcon => drawn(shape, "bold");
const picture = (shape: Icon): AppIcon => drawn(shape, "regular");

export const Check = sign(CheckBase);
export const ChevronDown = sign(CaretDown);
export const ChevronLeft = sign(CaretLeft);
export const ChevronRight = sign(CaretRight);
export const ExternalLink = sign(ArrowSquareOut);
export const LoaderCircle = sign(CircleNotch);
export const Menu = sign(List);
export const MoreHorizontal = sign(DotsThree);
export const Search = sign(MagnifyingGlass);
export const X = sign(XBase);

export const Bell = picture(BellBase);
export const Building2 = picture(Buildings);
export const CalendarDays = picture(CalendarDots);
export const ChartNoAxesColumn = picture(ChartBar);
export const CircleCheck = picture(CheckCircle);
export const CircleX = picture(XCircle);
export const ClipboardList = picture(ClipboardText);
export const CloudOff = picture(CloudSlash);
export const FlaskConical = picture(Flask);
export const Globe = picture(GlobeBase);
export const Info = picture(InfoBase);
export const LayoutDashboard = picture(SquaresFour);
export const ListChecks = picture(ListChecksBase);
export const Lock = picture(LockBase);
export const MessageCircle = picture(ChatCircleDots);
export const Package = picture(PackageBase);
export const Paint = picture(PaintBrushBroad);
export const PanelLeft = picture(SidebarSimple);
export const PhoneCall = picture(PhoneCallBase);
export const Pill = picture(PillBase);
export const Receipt = picture(ReceiptBase);
export const Settings = picture(GearSix);
export const Star = drawn(StarBase, "fill");
export const Stethoscope = picture(StethoscopeBase);
export const Trash2 = picture(Trash);
export const TriangleAlert = picture(Warning);
export const Upload = picture(UploadSimple);
export const UserRound = picture(User);
export const UsersRound = picture(UsersThree);
