import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseDockerPort } from "./util-common";

describe("parseDockerPort", () => {
    it("parses short syntax string ports", () => {
        assert.deepEqual(parseDockerPort("3000", "localhost"), {
            url: "http://localhost:3000",
            display: "3000",
        });
        assert.deepEqual(parseDockerPort("8000:8000", "localhost"), {
            url: "http://localhost:8000",
            display: "8000",
        });
        assert.deepEqual(parseDockerPort("127.0.0.1:8001:8001", "localhost"), {
            url: "http://127.0.0.1:8001",
            display: "127.0.0.1:8001",
        });
        assert.deepEqual(parseDockerPort("0.0.0.0:8080->8080/tcp", "localhost"), {
            url: "http://localhost:8080",
            display: "8080",
        });
        assert.deepEqual(parseDockerPort("6060:6060/udp", "localhost"), {
            url: "udp://localhost:6060",
            display: "6060",
        });
        assert.deepEqual(parseDockerPort("443:443", "example.com"), {
            url: "https://example.com:443",
            display: "443",
        });
    });

    it("parses numeric ports from unquoted YAML values", () => {
        assert.deepEqual(parseDockerPort(3000, "localhost"), {
            url: "http://localhost:3000",
            display: "3000",
        });
    });

    it("parses Docker Compose long syntax port objects", () => {
        assert.deepEqual(parseDockerPort({
            mode: "ingress",
            protocol: "tcp",
            published: 30432,
            target: 30432,
        }, "localhost"), {
            url: "http://localhost:30432",
            display: "30432",
        });

        assert.deepEqual(parseDockerPort({
            host_ip: "127.0.0.1",
            published: "8001",
            target: 8001,
            protocol: "tcp",
        }, "localhost"), {
            url: "http://127.0.0.1:8001",
            display: "127.0.0.1:8001",
        });

        assert.deepEqual(parseDockerPort({
            published: "8000-8010",
            target: 80,
            protocol: "udp",
        }, "localhost"), {
            url: "udp://localhost:8000",
            display: "8000-8010",
        });

        assert.deepEqual(parseDockerPort({
            published: 443,
            target: 8443,
        }, "example.com"), {
            url: "https://example.com:443",
            display: "443",
        });

        assert.deepEqual(parseDockerPort({
            target: 3000,
        }, "localhost"), {
            url: "http://localhost:3000",
            display: "3000",
        });
    });
});
