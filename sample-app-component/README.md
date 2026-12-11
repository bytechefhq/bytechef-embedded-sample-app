# sample-app-component

A ByteChef custom component, written in Java, that lets workflows and agents inside ByteChef call back into the
embedded sample app. It is built the same way as `bytechef-sample-custom-component-java`.

The component is named `sampleApp` (title **Sample app**, version 1).

## Actions

| Action | Name | Inputs | POSTs to |
|---|---|---|---|
| Send result | `sendResult` | `group`, `result` | `{baseUrl}/api/workflow-builder-agent/results` |
| Send reply | `sendReply` | `requestId`, `reply` | `{baseUrl}/api/workflow-builder-agent/replies` |

Every workflow the agent builds ends with `sendResult`; the in-ByteChef agent answers with `sendReply`. Both send a
compact JSON body, for example `{"group":"...","result":"..."}`. A non-2xx answer fails the step, so the run shows the
failure.

## Connection

| Property | |
|---|---|
| `baseUrl` | URL of the sample app, for example `https://my-app.example.com`. |
| `signingSecret` | The whole signing secret, including the `whsec_` prefix. |

## Signature

Each request carries the header `X-ByteChef-Signature: t=<epoch millis>,v1=<hex>`, where `v1` is the lowercase hex
HMAC-SHA256 of `<t>.<raw body>` keyed with the whole signing secret. The sample app verifies it with
`verifyTriggerEventSignature` in `front-end/src/lib/trigger-api/signature.ts`, which accepts a 5 minute tolerance.

## Build

```bash
./gradlew test jar
```

The jar is written to `build/libs/sample-app-component-1.0.0.jar`. It needs JDK 25; the Gradle wrapper is checked in.
The icon is shipped as `assets/sample-app.svg` and, because ByteChef loads the icon from `assets/sample.svg`, as
`assets/sample.svg` as well.

## Upload

Custom components are an Enterprise Edition feature. Uploading requires the `ADMIN` authority.

From the UI: open **Settings > Custom Components**, click **New Component > Import Component**, pick the jar and click
**Import**.

Through the API, with an Admin API key:

```bash
curl -X POST "$BYTECHEF_URL/api/platform/v1/custom-components/deploy" \
  -H "Authorization: Bearer $BYTECHEF_ADMIN_API_KEY" \
  -F "componentFile=@build/libs/sample-app-component-1.0.0.jar"
```

A successful deploy answers `204 No Content`. To change the component, rebuild the jar and upload it again.
