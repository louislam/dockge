import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { callbackError, ValidationError } from "./util-server";
import { ERROR_TYPE_VALIDATION } from "../common/util-common";

describe("callbackError", () => {
    it("sends ERROR_TYPE_VALIDATION for ValidationError", () => {
        let received : unknown;
        callbackError(new ValidationError("Stack not found"), (res : unknown) => {
            received = res;
        });

        assert.deepEqual(received, {
            ok: false,
            type: ERROR_TYPE_VALIDATION,
            msg: "Stack not found",
            msgi18n: true,
        });
    });

    it("sends standard error payload for plain Error", () => {
        let received : unknown;
        callbackError(new Error("Unexpected failure"), (res : unknown) => {
            received = res;
        });

        assert.deepEqual(received, {
            ok: false,
            msg: "Unexpected failure",
            msgi18n: true,
        });
    });
});
