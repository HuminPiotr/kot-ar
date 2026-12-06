// Builds the fake camera video with the printed cards if it isn't there yet.
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

export default function globalSetup() {
  if (!existsSync('tests/fixtures/karty.mjpeg') || !existsSync('tests/fixtures/kolko-przesuniete.mjpeg')) execFileSync('python3', ['scripts/make-fake-camera.py'], { stdio: 'inherit' });
}
