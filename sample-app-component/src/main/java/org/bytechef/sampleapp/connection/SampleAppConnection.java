package org.bytechef.sampleapp.connection;

import static com.bytechef.component.definition.ComponentDsl.authorization;
import static com.bytechef.component.definition.ComponentDsl.connection;
import static com.bytechef.component.definition.ComponentDsl.string;

import com.bytechef.component.definition.Authorization.AuthorizationType;
import com.bytechef.component.definition.ComponentDsl.ModifiableConnectionDefinition;
import com.bytechef.component.definition.Property.ControlType;

public final class SampleAppConnection {

    public static final String BASE_URL = "baseUrl";
    public static final String SIGNING_SECRET = "signingSecret";

    public static final ModifiableConnectionDefinition CONNECTION_DEFINITION = connection()
        .authorizations(
            authorization(AuthorizationType.CUSTOM)
                .title("Sample app")
                .properties(
                    string(BASE_URL)
                        .label("Sample app URL")
                        .required(true),
                    string(SIGNING_SECRET)
                        .label("Signing secret")
                        .required(true)
                        .controlType(ControlType.PASSWORD)));

    private SampleAppConnection() {
    }
}
