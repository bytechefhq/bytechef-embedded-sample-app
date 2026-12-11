package org.bytechef.sampleapp;

import com.bytechef.component.definition.ActionContext;
import com.bytechef.component.definition.Context.ContextFunction;
import com.bytechef.component.definition.Context.Http;
import com.bytechef.component.definition.Context.Http.Body;
import com.bytechef.component.definition.Context.Http.Executor;
import com.bytechef.component.definition.Context.Http.Response;
import com.bytechef.component.definition.Parameters;
import java.lang.reflect.Proxy;
import java.util.HashMap;
import java.util.Map;

public final class FakeActionContext {

    private final ActionContext actionContext;
    private Body body;
    private final Map<String, String> headers = new HashMap<>();
    private final int statusCode;
    private String url;

    public FakeActionContext(int statusCode) {
        this.statusCode = statusCode;

        Response response = proxy(Response.class, (methodName, arguments) -> {
            if (methodName.equals("getStatusCode")) {
                return this.statusCode;
            }

            throw new UnsupportedOperationException(methodName);
        });

        Executor[] executorHolder = new Executor[1];

        executorHolder[0] = proxy(Executor.class, (methodName, arguments) -> {
            if (methodName.equals("execute")) {
                return response;
            }

            if (methodName.equals("body")) {
                body = (Body) arguments[0];
            } else if (methodName.equals("header")) {
                headers.put((String) arguments[0], (String) arguments[1]);
            }

            return executorHolder[0];
        });

        Http http = proxy(Http.class, (methodName, arguments) -> {
            if (methodName.equals("post")) {
                url = (String) arguments[0];

                return executorHolder[0];
            }

            throw new UnsupportedOperationException(methodName);
        });

        actionContext = proxy(ActionContext.class, (methodName, arguments) -> {
            if (methodName.equals("http")) {
                @SuppressWarnings("unchecked")
                ContextFunction<Http, Object> httpFunction = (ContextFunction<Http, Object>) arguments[0];

                return httpFunction.apply(http);
            }

            throw new UnsupportedOperationException(methodName);
        });
    }

    public static Parameters parameters(Map<String, String> values) {
        return proxy(Parameters.class, (methodName, arguments) -> {
            if (methodName.equals("getRequiredString")) {
                String value = values.get((String) arguments[0]);

                if (value == null) {
                    throw new IllegalArgumentException("Missing " + arguments[0]);
                }

                return value;
            }

            throw new UnsupportedOperationException(methodName);
        });
    }

    public ActionContext actionContext() {
        return actionContext;
    }

    public Body body() {
        return body;
    }

    public String header(String name) {
        return headers.get(name);
    }

    public String url() {
        return url;
    }

    private static <T> T proxy(Class<T> type, ProxyHandler handler) {
        Object proxyInstance = Proxy.newProxyInstance(
            FakeActionContext.class.getClassLoader(), new Class<?>[] {type},
            (proxyObject, method, arguments) -> handler.handle(method.getName(), arguments));

        return type.cast(proxyInstance);
    }

    @FunctionalInterface
    private interface ProxyHandler {

        Object handle(String methodName, Object[] arguments) throws Exception;
    }
}
