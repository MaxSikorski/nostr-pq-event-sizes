# Nostr PQ event sizes

Measure the exact UTF-8 byte count of a synthetic key-state update under two pinned revisions of [Nostr PR #2566](https://github.com/nostr-protocol/nips/pull/2566). The calculator opens with the **revised draft (680c15b)**. Choose **Original (29f766c)** to reproduce the first release.

## [Open the event size calculator](https://maxsikorski.github.io/nostr-pq-event-sizes/)

For offline use, open **docs/index.html** in a modern browser. Pick a revision, set the device counts, and download the exact compact JSON being measured. The example message budget is 65,535 bytes. Clear it for an unknown budget.

## Reference measurements

With each draft's default root algorithm, active expirations enabled and a next-root commitment:

| Draft | Active | Retired | Complete message | Against 65,535 bytes |
| --- | ---: | ---: | ---: | ---: |
| Original | 1 | — | 13,675 B | 51,860 B remaining |
| Original | 29 | — | 64,271 B | 1,264 B remaining |
| Original | 30 | — | 66,078 B | 543 B over |
| Revised | 1 | 1 | 45,720 B | 19,815 B remaining |
| Revised | 3 | 10 | 65,705 B | 170 B over |
| Revised | 30 | 0 | 96,567 B | 31,032 B over |
| Revised | 30 | 20 | 132,907 B | 67,372 B over |

The two 30-active-device fixtures differ by **30,489 bytes**. The revised fixture includes a larger cold-root signature, a different root key and algorithm label, a root epoch, and explicit device status. With default settings, each additional original device adds 1,807 bytes. A revised active record adds 1,816 bytes and a retained retired record adds 1,817 bytes.

## Run the CLI

Use Node.js 20 or newer. No installation of dependencies is required.

```sh
node cli.mjs --devices 3 --retired 10 --limit 65535
node cli.mjs --devices 30 --json
node cli.mjs --devices 30 --fixture | wc -c
node cli.mjs --profile original --devices 30 --fixture | wc -c
node cli.mjs --profile original --root slh-dsa-128s --no-expiry --no-next-root
node cli.mjs --help
```

An omitted limit is unknown. A valid calculation exits successfully even when it exceeds the budget. Scripts can read the nullable boolean `fits` in the JSON report. In both profiles, `--devices` counts active devices. Revised fixtures additionally accept `--retired`. Active and retired counts combined may total up to 1,000.

## What is being measured?

- The compact `["EVENT", event]` array in UTF-8, including a 10-byte publish wrapper, with no trailing newline. Network headers and compression are outside the measurement. Relays may apply other admission rules.
- Both profiles use example kind 10203, sequence 4, empty content, X-Wing (1,216-byte KEM public key), fixed-width legacy ID/pubkey/signature fields, and a 10-digit creation time. The measurements use synthetic keys and signatures with standard padded base64 for the post-quantum fields. The tool makes no relay requests.
- **Original.** ML-DSA-87 cold root by default (2,592-byte public key, 4,627-byte signature), with SLH-DSA-128s available for comparison. Device tags contain the key ID, algorithm, public key and optional expiry.
- **Revised.** SLH-DSA-SHA2-256s cold root by default (64-byte public key, 29,792-byte signature), with ML-DSA-87 as an alternative. The fixture includes `["root_epoch","0"]`. Each device uses a distinct 16-character hex ID and a 1,312-byte ML-DSA-44 public key. Active tags include `active` and may carry a 10-digit expiry. Retired tags include `retired` and a 10-digit retirement timestamp even when active expirations are switched off.
- Both default fixtures include the next-root commitment and omit revoked devices, rotation receipts and daily-event signatures. Switching an optional field off explores the byte cost; the calculator does not validate protocol conformance or cryptographic signatures.

Results and exact messages are available for the [original](fixtures/results.json) and [revised](fixtures/revised/results.json) profiles. Independently check the default 30-device counts with:

```sh
wc -c fixtures/30-devices.json fixtures/revised/30-active-0-retired.json
```

## Development

The CLI and browser calculator share the measurement code in `src/size.mjs`. The calculator interface lives in `web/`. After making changes, run `npm run build` and `npm test`. Commit the source changes along with any regenerated files in `docs/` and `fixtures/`.

## References

- [Revised key-state example and device lifecycle (680c15b)](https://github.com/erskingardner/nips/blob/680c15b119f42c42ced1659c029f87a2190e75b5/XX.md#single-replaceable-key-state-event-no-relay-chains)
- [Original key-state example (29f766c)](https://github.com/erskingardner/nips/blob/29f766c964b6e94514cd1d0cf3ab86db3c4f1dfc/XX.md#single-replaceable-key-state-event-no-relay-chains)
- [NIP-01 event format](https://github.com/nostr-protocol/nips/blob/master/01.md#events-and-signatures)
- [NIP-11 relay limits](https://github.com/nostr-protocol/nips/blob/master/11.md#limitation)
