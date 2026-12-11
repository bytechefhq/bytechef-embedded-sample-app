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

## Create the connection and the agent reference

Every call below acts as the demo user. Replace the hosts, the environment and the external user id with the values in
`front-end/.env.local`; the defaults are shown.

1. Get the demo user's token from the sample back-end (`POST /api/token`), then create the `sampleApp` connection
   (`POST /api/embedded/v1/components/sampleApp/connections`). The answer holds the connection `id`. `baseUrl` is this
   app as ByteChef reaches it, and `signingSecret` is the whole secret, `whsec_` prefix included; put the same value in
   `WORKFLOW_BUILDER_AGENT_SIGNING_SECRET`.

   ```bash
   TOKEN=$(curl -s -X POST http://localhost:3001/api/token \
     -H 'Content-Type: application/json' \
     -d '{"externalUserId":"1234567890","name":"John Doe"}' | jq -r .token)

   curl -X POST http://localhost:8080/api/embedded/v1/components/sampleApp/connections \
     -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -H 'X-Environment: DEVELOPMENT' \
     -d '{"name":"Sample app","connectionVersion":1,"authorizationType":"CUSTOM",
       "parameters":{"baseUrl":"<this app, as ByteChef reaches it>","signingSecret":"whsec_<your secret>"}}'
   ```

2. Import the agent workflow (copy it from the **Agent in ByteChef** setup card) into an admin Embedded project, and note
   its workflow UUID. Provision a reference to it for the demo user, through the sample app's proxy
   (`POST /api/embedded/v1/automation/workflow-templates/{workflowUuid}/provision` in ByteChef). It answers `204`.

   ```bash
   curl -X POST http://localhost:3000/api/automation/<agent workflow uuid>/provision \
     -H 'Content-Type: application/json' -d '{"connections":{"sampleApp":<connection id>}}'
   ```

3. List the demo user's workflows (`GET /api/embedded/v1/automation/workflows`). The entry whose `kind` is `REFERENCE`
   and whose `automationUuid` is the imported workflow's UUID is the reference; its `workflowUuid` is the value for
   `WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID`.

   ```bash
   curl http://localhost:3000/api/automation/workflows
   ```

4. Enable the reference (`POST /api/embedded/v1/automation/workflows/{workflowUuid}/enable`).

   ```bash
   curl -X POST http://localhost:3000/api/automation/<reference workflowUuid>/enable
   ```
