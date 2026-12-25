// Genera archivos .fit de actividad con el kit oficial de Garmin (para las pruebas).
import { Encoder, Profile, Decoder, Stream } from '@garmin/fitsdk';
export function makeFit({ start, fileType = 'activity', minutes = 60, sport = 'running', subSport = 'trail', hr = 140, climb = 300, km = 10, compressed = false }) {
  const enc = new Encoder();
  const t0 = new Date(start);
  enc.onMesg(Profile.MesgNum.FILE_ID, { type: fileType, manufacturer: 'development', product: 1, serialNumber: 1234, timeCreated: t0 });
  const n = minutes * 6; // un punto cada 10 s
  let last = t0;
  for (let i = 0; i <= n; i++) {
    last = new Date(t0.getTime() + i * 10000);
    enc.onMesg(Profile.MesgNum.RECORD, { timestamp: last, heartRate: Math.round(hr + 15 * Math.sin(i / 30)), distance: km * 1000 * i / n, enhancedAltitude: 500 + climb * Math.sin(Math.PI * i / n) });
  }
  const s = minutes * 60;
  enc.onMesg(Profile.MesgNum.LAP, { messageIndex: 0, timestamp: last, startTime: t0, totalElapsedTime: s, totalTimerTime: s, totalDistance: km * 1000, event: 'lap', eventType: 'stop' });
  enc.onMesg(Profile.MesgNum.SESSION, { messageIndex: 0, timestamp: last, startTime: t0, totalElapsedTime: s, totalTimerTime: s, totalDistance: km * 1000, totalAscent: climb,
    avgHeartRate: hr, maxHeartRate: hr + 15, sport, subSport, event: 'session', eventType: 'stop', firstLapIndex: 0, numLaps: 1 });
  enc.onMesg(Profile.MesgNum.ACTIVITY, { timestamp: last, numSessions: 1, type: 'manual', event: 'activity', eventType: 'stop' });
  return Buffer.from(enc.close());
}
export function decodeFit(buf) {
  const { messages, errors } = new Decoder(Stream.fromByteArray(buf)).read();
  return { errors, session: messages.sessionMesgs && messages.sessionMesgs[0] };
}
