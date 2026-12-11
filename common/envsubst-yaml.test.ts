import { describe, it } from "node:test";
import assert from "node:assert/strict";
import yaml from "yaml";
import { envsubstYAML } from "./util-common";

describe("envsubstYAML", () => {
    it("substitutes variables in scalar values and string arrays", () => {
        const input = [
            "services:",
            "  app:",
            "    image: nginx:${TAG}",
            "    ports:",
            "      - \"${HOST_PORT}:80\"",
        ].join("\n");

        const output = envsubstYAML(input, {
            TAG: "1.27",
            HOST_PORT: "8080",
        });
        const parsed = yaml.parse(output);

        assert.equal(parsed.services.app.image, "nginx:1.27");
        assert.deepEqual(parsed.services.app.ports, [ "8080:80" ]);
    });

    it("substitutes variables inside mappings nested in sequences", () => {
        const input = [
            "services:",
            "  app:",
            "    image: nginx:latest",
            "    ports:",
            "      - target: 80",
            "        published: \"${HOST_PORT}\"",
            "        host_ip: \"${BIND_IP}\"",
            "    volumes:",
            "      - type: bind",
            "        source: \"${DATA_DIR}/html\"",
            "        target: /usr/share/nginx/html",
        ].join("\n");

        const output = envsubstYAML(input, {
            HOST_PORT: "8080",
            BIND_IP: "127.0.0.1",
            DATA_DIR: "/srv/data",
        });
        const parsed = yaml.parse(output);

        assert.equal(parsed.services.app.ports[0].published, "8080");
        assert.equal(parsed.services.app.ports[0].host_ip, "127.0.0.1");
        assert.equal(parsed.services.app.volumes[0].source, "/srv/data/html");
    });

    it("substitutes variables inside nested sequences", () => {
        const input = [
            "matrix:",
            "  - - \"${FIRST}\"",
            "    - \"${SECOND}\"",
        ].join("\n");

        const output = envsubstYAML(input, {
            FIRST: "alpha",
            SECOND: "beta",
        });
        const parsed = yaml.parse(output);

        assert.deepEqual(parsed.matrix, [[ "alpha", "beta" ]]);
    });

    it("handles empty, comment-only, and scalar YAML documents without throwing", () => {
        assert.equal(yaml.parse(envsubstYAML("", { FOO: "bar" })), null);
        assert.equal(yaml.parse(envsubstYAML("# just a comment\n", { FOO: "bar" })), null);
        assert.equal(yaml.parse(envsubstYAML("\"${FOO}\"\n", { FOO: "bar" })), "bar");
    });
});
