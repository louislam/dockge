import { defineComponent } from "vue";

export default defineComponent({
    data() {
        return {
            windowWidth: window.innerWidth,
        };
    },

    computed: {
        /**
         * Determine whether the current viewport should use the mobile layout.
         * @returns {boolean} True when viewport width is at or below the Bootstrap md breakpoint.
         */
        isMobile() : boolean {
            return this.windowWidth <= 767;
        },
    },

    mounted() {
        window.addEventListener("resize", this.onMobileResize);
    },

    beforeUnmount() {
        window.removeEventListener("resize", this.onMobileResize);
    },

    methods: {
        /**
         * Sync tracked viewport width on window resize.
         * @returns {void}
         */
        onMobileResize() {
            this.windowWidth = window.innerWidth;
        },
    },
});
