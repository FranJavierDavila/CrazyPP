"use client";

import {
  getClubDivisionMeta,
  resolveClubDivision,
  resolveClubInsigniaId,
} from "@/lib/club-types";

export interface ClubEmblemProps {
  crestIcon?: string;
  division?: number;
  size?: "sm" | "md" | "lg" | "xl";
  showFrame?: boolean;
  className?: string;
  alt?: string;
}

const SIZE_CLASSES: Record<NonNullable<ClubEmblemProps["size"]>, string> = {
  sm: "h-12 w-12",
  md: "h-16 w-16",
  lg: "h-24 w-24",
  xl: "h-32 w-32",
};

/**
 * Emblema compuesto de club:
 *  1. Fondo oscuro redondeado que encaja dentro del marco de división
 *  2. Insignia del club (club1..club16.png)
 *  3. Marco de división (Division1..Division5.png) superpuesto ENCIMA
 */
export function ClubEmblem({
  crestIcon,
  division = 5,
  size = "md",
  showFrame = true,
  className = "",
  alt = "Insignia de club",
}: ClubEmblemProps) {
  const insId = resolveClubInsigniaId(crestIcon);
  const divNum = resolveClubDivision(division);
  const divMeta = getClubDivisionMeta(divNum);

  return (
    <div
      className={`relative shrink-0 select-none ${SIZE_CLASSES[size]} ${className}`}
      title={showFrame ? divMeta.labelEs : alt}
    >
      {/* Fondo oscuro redondeado ajustado al borde interior del marco */}
      <div
        aria-hidden="true"
        className="absolute inset-x-[5.5%] top-[2.5%] bottom-[9.5%] rounded-[14%] bg-gradient-to-b from-[#1a3057] via-[#0e1c36] to-[#08101e]"
      />
      {/* Insignia del club */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/assets/clubs/insignias/${insId}.png`}
        alt={alt}
        className="pointer-events-none relative z-10 h-[82%] w-[82%] mx-auto translate-y-[4%] object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
      />
      {/* Marco de división superpuesto encima */}
      {showFrame && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={divMeta.frameUrl}
          alt={divMeta.labelEs}
          className="pointer-events-none absolute inset-0 z-20 h-full w-full object-contain"
        />
      )}
    </div>
  );
}
