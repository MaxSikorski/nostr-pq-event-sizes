# Nostr PQ event sizes

Measure the exact UTF-8 byte count of a synthetic key-state update modeled on [Nostr PR #2566, revision 29f766c](https://github.com/erskingardner/nips/blob/29f766c964b6e94514cd1d0cf3ab86db3c4f1dfc/XX.md#single-replaceable-key-state-event-no-relay-chains). The question is whether a particular serialized message fits a specified byte budget. A relay can have other admission rules.

## Open the calculator

Open **docs/index.html** in a modern browser. It is self-contained and works offline. Change the number of devices, cold root algorithm, device expiry fields, next-root commitment or relay byte limit. Download the measured JSON to inspect every byte. The example budget is 65,535 bytes. Clear it if the relay has no advertised limit.

## Run the CLI

With Node.js 20 or newer, run these in the project directory. No package installation is required.

```sh
node cli.mjs --devices 29 --limit 65535
node cli.mjs --devices 30 --limit 65535 --json
node cli.mjs --devices 30 --fixture | wc -c
node cli.mjs --root slh-dsa-128s --no-expiry --no-next-root
node cli.mjs --help
npm test
npm run build
```

The first command reports 64,271 bytes, leaving 1,264 bytes. The third prints 66,078. The CLI treats an omitted limit as unknown. A valid calculation exits successfully even when the message exceeds the budget. Scripts can read the nullable boolean `fits` in the JSON report. The tool accepts 0–1,000 devices to bound memory use.

## Reference measurements

| Devices | EVENT message bytes | Difference from 65,535 B |
| ---: | ---: | ---: |
| 1 | 13,675 | 51,860 remaining |
| 29 | 64,271 | 1,264 remaining |
| 30 | 66,078 | 543 over |

Each additional device in this profile adds 1,807 bytes. This is specific to the tag names, encoding and options below. NIP-11 includes an example document with a 65,535-byte message limit. Actual relay operators set their own limits.

## What is being measured?

- A compact JSON array containing the string `EVENT` and the event object, encoded in UTF-8, with no trailing newline. The publish wrapper adds 10 bytes. Message limits count the serialized JSON. The measurement excludes networking headers and compression.
- Example kind 10203, version `nostr-pq/v1`, sequence string `4`, empty content, fixed 10-digit creation time, and fixed-width hexadecimal legacy event ID, pubkey and signature. Kind allocation and other wire details remain open upstream.
- Default ML-DSA-87 cold root (2,592-byte public key, 4,627-byte signature). The alternate SLH-DSA-128s profile uses 32 and 7,856 bytes respectively, with the example algorithm label `slh-dsa-128s`. The KEM is X-Wing with a 1,216-byte public key.
- Every device adds one ML-DSA-44 public key (1,312 bytes), a 16-character hexadecimal device ID, an algorithm label and, by default, a 10-character decimal expiry. The next-root commitment is enabled by default. No root-rotation handoff or daily-event pqsig is included.
- Keys and signatures are deterministic placeholders with canonical padded base64 for PQ fields. These events are measurement fixtures. They carry no valid signatures and the tool makes no relay requests.

The generated [results](fixtures/results.json) record the profile and revision. Compare the [29-device](fixtures/29-devices.json) and [30-device](fixtures/30-devices.json) messages directly. To reproduce the counts independently, run `wc -c fixtures/*-devices.json`.

## Develop and publish

Edit the shared measurement code in `src/size.mjs` or the calculator interface in `web/`. Run `npm run build` and commit both the source and generated files. GitHub Actions runs the tests, checks for stale output and opens the release page in headless Chrome.

For GitHub Pages, push the project contents to your repository's default branch. In **Settings → Pages → Build and deployment**, select **Deploy from a branch**, the default branch, and **/docs**, then save. GitHub provides the published URL on that screen. The hosted version requests Inter from Google Fonts and falls back to local fonts. All functional assets are embedded, so project subpaths work without configuration.

[Draft key-state example](https://github.com/erskingardner/nips/blob/29f766c964b6e94514cd1d0cf3ab86db3c4f1dfc/XX.md#single-replaceable-key-state-event-no-relay-chains) · [NIP-01 event format](https://github.com/nostr-protocol/nips/blob/master/01.md) · [NIP-11 message limit](https://github.com/nostr-protocol/nips/blob/master/11.md#limitation)
