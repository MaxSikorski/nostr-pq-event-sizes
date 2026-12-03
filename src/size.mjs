// The first root in each pinned profile is its default.
export const profiles = Object.freeze({
  revised: {
    revision: '680c15b119f42c42ced1659c029f87a2190e75b5',
    roots: ['slh-dsa-sha2-256s', 'ml-dsa-87']
  },
  original: {
    revision: '29f766c964b6e94514cd1d0cf3ab86db3c4f1dfc',
    roots: ['ml-dsa-87', 'slh-dsa-128s']
  }
});
export const roots = Object.freeze({
  'slh-dsa-sha2-256s': { keyBytes: 64, signatureBytes: 29792 },
  'ml-dsa-87': { keyBytes: 2592, signatureBytes: 4627 },
  'slh-dsa-128s': { keyBytes: 32, signatureBytes: 7856 }
});
export const defaults = Object.freeze({
  devices: 30, retired: 0, profile: 'revised', expiry: true, nextRoot: true, limit: null
});
export const maxDevices = 1000; // Bound fixture allocation in the interactive calculator.
const encoder = new TextEncoder();
function zeroBase64(bytes) {
  const padding = (3 - bytes % 3) % 3;
  return 'A'.repeat(4 * Math.ceil(bytes / 3) - padding) + '='.repeat(padding);
}
export function measure(options = {}) {
  const { devices, retired, profile, expiry, nextRoot, limit } = { ...defaults, ...options };
  if (!Object.hasOwn(profiles, profile)) throw new Error('Choose the original or revised profile.');
  const { revision, roots: allowedRoots } = profiles[profile];
  const root = options.root ?? allowedRoots[0];
  if (!allowedRoots.includes(root)) throw new Error('Root algorithm unavailable in the selected profile.');
  const revised = profile === 'revised';
  if (![devices, retired].every(n => Number.isInteger(n) && n >= 0) || devices + retired > maxDevices) {
    throw new RangeError('Use whole device counts with a combined total from 0 to 1,000.');
  }
  if (!revised && retired !== 0) throw new Error('Retired records require the revised profile.');
  if (typeof expiry !== 'boolean' || typeof nextRoot !== 'boolean') throw new Error('Fixture switches must be boolean.');
  if (limit !== null && (!Number.isSafeInteger(limit) || limit < 0)) {
    throw new RangeError('Message limit must be a nonnegative safe integer or unknown.');
  }

  const suite = roots[root];
  const tags = [
    ['v', 'nostr-pq/v1'], ['pq_id', '2'.repeat(64)]
  ];
  if (revised) tags.push(['root_epoch', '0']);
  tags.push(['seq', '4'], ['root', root, zeroBase64(suite.keyBytes)]);
  if (nextRoot) tags.push(['next_root', '3'.repeat(64)]);
  tags.push(['kem', 'x-wing', zeroBase64(1216)]);
  const hotKey = zeroBase64(1312);
  for (let index = 0; index < devices + retired; index++) {
    const keyId = index.toString(16).padStart(16, '0');
    const hot = ['hot', keyId, 'ml-dsa-44', hotKey];
    if (index < devices) {
      if (revised) hot.push('active');
      if (expiry) hot.push('1796295600');
    } else {
      hot.push('retired', '1796291900');
    }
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
      revision, devices, ...(revised ? { retired, totalDevices: devices + retired } : {}), root, expiry, nextRoot, eventBytes, messageBytes,
      wrapperBytes: messageBytes - eventBytes, tags: tags.length, limit,
      remainingBytes: limit === null ? null : limit - messageBytes,
      fits: limit === null ? null : messageBytes <= limit
    }
  };
}
