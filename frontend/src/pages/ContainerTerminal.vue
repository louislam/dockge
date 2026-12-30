<template>
    <transition name="slide-fade" appear>
        <div>
            <div v-if="$root.isMobile" class="mb-2">
                <router-link :to="stackRouteLink" class="btn btn-sm btn-normal">
                    <font-awesome-icon icon="arrow-left" class="me-1" /> {{ stackName }}
                </router-link>
            </div>

            <h1 class="mb-3">{{ $t("terminal") }} - {{ serviceName }} ({{ stackName }})</h1>

            <div class="mb-3">
                <router-link :to="sh" class="btn btn-normal me-2">{{ $t("Switch to sh") }}</router-link>
            </div>

            <Terminal class="terminal" :rows="20" mode="interactive" :name="terminalName" :stack-name="stackName" :service-name="serviceName" :shell="shell" :endpoint="endpoint"></Terminal>
        </div>
    </transition>
</template>

<script>
import { getContainerExecTerminalName } from "../../../common/util-common";

export default {
    components: {
    },
    data() {
        return {

        };
    },
    computed: {
        stackName() {
            return this.$route.params.stackName;
        },
        endpoint() {
            return this.$route.params.endpoint || "";
        },
        shell() {
            return this.$route.params.type;
        },
        serviceName() {
            return this.$route.params.serviceName;
        },
        terminalName() {
            return getContainerExecTerminalName(this.endpoint, this.stackName, this.serviceName, 0);
        },
        sh() {
            let endpoint = this.$route.params.endpoint;

            let data = {
                name: "containerTerminal",
                params: {
                    stackName: this.stackName,
                    serviceName: this.serviceName,
                    type: "sh",
                },
            };

            if (endpoint) {
                data.name = "containerTerminalEndpoint";
                data.params.endpoint = endpoint;
            }

            return data;
        },
        /**
         * Build route path back to the parent stack compose page.
         * @returns {string} Route path.
         */
        stackRouteLink() {
            if (this.endpoint) {
                return `/compose/${this.stackName}/${this.endpoint}`;
            } else {
                return `/compose/${this.stackName}`;
            }
        },
    },
    mounted() {

    },
    methods: {

    }
};
</script>

<style scoped lang="scss">
.terminal {
    height: 410px;

    .mobile & {
        height: 60vh;
        min-height: 280px;
    }
}
</style>
