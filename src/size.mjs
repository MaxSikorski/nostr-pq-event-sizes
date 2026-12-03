// Sizes and tag names from XX.md at this revision. All serialized values are public fixtures.
export const revision = '29f766c964b6e94514cd1d0cf3ab86db3c4f1dfc';
export const roots = Object.freeze({
  'ml-dsa-87': { keyBytes: 2592, signatureBytes: 4627 },
  'slh-dsa-128s': { keyBytes: 32, signatureBytes: 7856 }
});
export const defaults = Object.freeze({
  devices: 30, root: 'ml-dsa-87', expiry: true, nextRoot: true, limit: null
});
export const maxDevices = 1000; // Bound fixture allocation in the interactive calculator.
const encoder = new TextEncoder();
function zeroBase64(bytes) {
  const padding = (3 - bytes % 3) % 3;
  return 'A'.repeat(4 * Math.ceil(bytes / 3) - padding) + '='.repeat(padding);
}
export function measure(options = {}) {
  const { devices, root, expiry, nextRoot, limit } = { ...defaults, ...options };
  if (!Number.isInteger(devices) || devices < 0 || devices > maxDevices) {
    throw new RangeError('Device count must be a whole number from 0 to 1000.');
  }
  if (!Object.hasOwn(roots, root)) throw new Error('Unknown root algorithm.');
  if (typeof expiry !== 'boolean' || typeof nextRoot !== 'boolean') throw new Error('Fixture switches must be boolean.');
  if (limit !== null && (!Number.isSafeInteger(limit) || limit < 0)) {
    throw new RangeError('Message limit must be a nonnegative safe integer or unknown.');
  }

  const suite = roots[root];
  const tags = [
    ['v', 'nostr-pq/v1'], ['pq_id', '2'.repeat(64)], ['seq', '4'],
    ['root', root, zeroBase64(suite.keyBytes)]
  ];
  if (nextRoot) tags.push(['next_root', '3'.repeat(64)]);
  tags.push(['kem', 'x-wing', zeroBase64(1216)]);
  const hotKey = zeroBase64(1312);
  for (let index = 0; index < devices; index++) {
    const keyId = index.toString(16).padStart(16, '0');
    const hot = ['hot', keyId, 'ml-dsa-44', hotKey];
    if (expiry) hot.push('1796295600');
    tags.push(hot);
  }
  tags.push(['rootsig', root, zeroBase64(suite.signatureBytes)]);
  const event = {
    id: '0'.repeat(64), pubkey: '1'.repeat(64), created_at: 1796292000,
    kind: 10203, tags, content: '', sig: '4'.repeat(128)
  };
  const message = JSON.stringify(['EVENT', event]);
  const eventBytes = encoder.encode(JSON.stringify(event)).length;
  const messageBytes = encoder.encode(message).length;
  return {
    message,
    report: {
      revision, devices, root, expiry, nextRoot, eventBytes, messageBytes,
      wrapperBytes: messageBytes - eventBytes, tags: tags.length, limit,
      remainingBytes: limit === null ? null : limit - messageBytes,
      fits: limit === null ? null : messageBytes <= limit
    }
  };
}
