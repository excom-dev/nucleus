import { Nucleus } from "../../nucleus";
// import "sass"
// import '../../styles/pokemon-demo.module.scss';
import {
  ApolloClient,
  InMemoryCache,
  HttpLink,
  from,
} from "@apollo/client/core";
import { superFetch } from "../../common";
import { onError } from "@apollo/client/link/error";
import * as _queries from "../../pages/api/graphql/queries/index";

const queries = Object.assign(
  {},
  ...Object.entries(_queries).map(([key, value]) => ({ [key]: value.default }))
);

const errorLink = onError(({ graphQLErrors, networkError, operation }) => {
  if (graphQLErrors)
    graphQLErrors.forEach(({ message, locations, path }) =>
      console.log(
        `[GraphQL error]: Message: ${message}, Location: ${locations}, Path: ${path}`
      )
    );
  if (networkError) {
    console.log("OP", operation);
    console.log("Context", operation.getContext());
    console.log(`[Network error]: ${networkError}`);
  }
});

const customFetch = (uri: string, options: RequestInit) => {
  const hostName = options?.headers?.host;
  const protocol =
    hostName && hostName.includes("localhost") ? "http" : "https";
  const apiUrl = hostName
    ? `${protocol}://${hostName}/api`
    : "http://localhost:3000/api";

  const returnApiUrl = apiUrl.concat(uri);
  // const body = options.body.replace(/\n|\\n/g, '')
  return superFetch(returnApiUrl, { mode: "cors", ...options });
};

const client = new ApolloClient({
  link: from([errorLink, new HttpLink({ fetch: customFetch })]),
  cache: new InMemoryCache(),
});

const fieldProcessors: Record<string, any> = {
  Int: (value: string) => Number(value),
};

const preparePayload = (queryName: string, variables: Record<string, any>) => {
  const ast = queries[queryName];
  const result = Object.assign(
    {},
    ...Object.entries(variables).map(([key, value]) => {
      const processor =
        fieldProcessors[
          ast.definitions
            ?.find((def) => def?.kind === "OperationDefinition")
            ?.variableDefinitions.find((v) => v?.variable?.name?.value === key)
            ?.type?.name?.value
        ];
      return { [key]: processor ? processor(value) : value };
    })
  );
  return result;
};

const fetchData = async (queryName: string, variables: Record<string, any>) => {
  const { data } = await client.query({
    query: queries[queryName],
    variables: preparePayload(queryName, variables),
  });
  return data?.[queryName];
};

export const ProviderGql = Nucleus({
  tag: "provider-gql",
  props: {
    query: "string",
    ready: "boolean",
    success: "boolean",
    loading: "boolean",
    error: "string",
    response: "array",
  },
})
  .onPropSet("ready", () => ({
    loading: true,
    success: false,
    error: null,
  }))
  .onPropSet("loading", async ({ query, dataset }) => {
    try {
      if (!query) throw new Error("Missing query");
      const data = await fetchData(query, dataset);
      return {
        loading: false,
        response: data,
        success: true,
        emit: ["success"],
      };
    } catch (e: any) {
      return {
        error: e.message,
        loading: false,
        success: false,
        emit: ["error"],
      };
    }
  });
