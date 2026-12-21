import { NextResponse } from "next/server";
import { defaultBroadcastHub } from "@/lib/broadcast-hub";
import {
  EXT_BALL_STATE,
  EXT_ROSTER_POSES,
  decodeBallStateBinary,
  decodeRosterPosesBinary,
} from "@/lib/v2-ext-decoder";

let bridgeSeq = 1;

/**
 * Puente de ingesta para paquetes binarios del Servidor Autoritativo v2:
 * - `0xA1` ROSTER_POSES
 * - `0xA2` BALL_STATE
 * Acepta `application/octet-stream` o JSON `{ packetBase64, seq? }`.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  try {
    const { matchId } = await context.params;
    const contentType = request.headers.get("content-type") ?? "";

    let bytes: Uint8Array;
    let seq = bridgeSeq++;

    if (contentType.includes("application/json")) {
      const body = (await request.json()) as {
        packetBase64?: string;
        seq?: number;
      };
      if (!body.packetBase64) {
        return NextResponse.json(
          { error: "Falta packetBase64." },
          { status: 400 }
        );
      }
      bytes = new Uint8Array(Buffer.from(body.packetBase64, "base64"));
      if (typeof body.seq === "number" && body.seq >= 0) seq = body.seq;
    } else {
      bytes = new Uint8Array(await request.arrayBuffer());
    }

    if (bytes.byteLength < 2) {
      return NextResponse.json({ error: "Paquete binario vacío." }, { status: 400 });
    }

    if (bytes[0] === EXT_ROSTER_POSES) {
      const decoded = decodeRosterPosesBinary(bytes, seq);
      if (!decoded) {
        return NextResponse.json(
          { error: "Paquete ROSTER_POSES (0xA1) malformado." },
          { status: 400 }
        );
      }
      const stats = defaultBroadcastHub.ingestPoseBatch(matchId, {
        poses: decoded.poses,
      });
      return NextResponse.json({
        ok: true,
        packetType: "ROSTER_POSES",
        tableId: decoded.tableId,
        ...stats,
      });
    }

    if (bytes[0] === EXT_BALL_STATE) {
      const ball = decodeBallStateBinary(bytes);
      if (!ball) {
        return NextResponse.json(
          { error: "Paquete BALL_STATE (0xA2) malformado." },
          { status: 400 }
        );
      }
      const stats = defaultBroadcastHub.ingestPoseBatch(matchId, { ball });
      return NextResponse.json({
        ok: true,
        packetType: "BALL_STATE",
        tableId: ball.tableId,
        ...stats,
      });
    }

    return NextResponse.json(
      { error: `Tipo de paquete no soportado: 0x${bytes[0].toString(16)}` },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: "Error decodificando paquete v2." },
      { status: 400 }
    );
  }
}
