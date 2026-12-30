<template>
    <div>
        <div class="d-flex justify-content-between align-items-center mb-3">
            <h1 class="mb-0">{{ $t("stacks") }}</h1>
            <router-link to="/compose" class="btn btn-primary">
                <font-awesome-icon icon="plus" class="me-1" /> {{ $t("compose") }}
            </router-link>
        </div>
        <StackList :scrollbar="false" />
    </div>
</template>

<script>
import StackList from "../components/StackList.vue";

export default {
    components: {
        StackList,
    },
    watch: {
        "$root.isMobile"(isMobile) {
            if (!isMobile) {
                this.$router.replace("/");
            }
        },
    },
    mounted() {
        if (!this.$root.isMobile) {
            this.$router.replace("/");
        }
    },
};
</script>
