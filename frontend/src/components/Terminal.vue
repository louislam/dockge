<template>
    <div class="shadow-box terminal-wrapper" :class="{ 'display-only': mode === 'displayOnly' }">
        <div v-pre ref="terminal" class="main-terminal"></div>
    </div>
</template>

<script>
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { TERMINAL_COLS, TERMINAL_ROWS } from "../../../common/util-common";

export default {
    /**
     * @type {Terminal}
     */
    terminal: null,
    components: {

    },
    props: {
        name: {
            type: String,
            required: true,
        },

        endpoint: {
            type: String,
            required: true,
        },

        // Require if mode is interactive
        stackName: {
            type: String,
            default: "",
        },

        // Require if mode is interactive
        serviceName: {
            type: String,
            default: "",
        },

        // Require if mode is interactive
        shell: {
            type: String,
            default: "bash",
        },

        rows: {
            type: Number,
            default: TERMINAL_ROWS,
        },

        cols: {
            type: Number,
            default: TERMINAL_COLS,
        },

        // Mode
        // displayOnly: Only display terminal output
        // mainTerminal: Allow input limited commands and output
        // interactive: Free input and output
        mode: {
            type: String,
            default: "displayOnly",
        }
    },
    emits: [ "has-data" ],
    data() {
        return {
            first: true,
            terminalInputBuffer: "",
            cursorPosition: 0,
            touchLastY: null,
            touchScrollAccumulator: 0,
            resizeObserver: null,
            lastCols: 0,
            lastRows: 0,
        };
    },
    created() {

    },
    mounted() {
        let cursorBlink = true;
        let disableStdin = false;

        if (this.mode === "displayOnly") {
            cursorBlink = false;
            disableStdin = true;
        }

        this.terminal = new Terminal({
            fontSize: this.$root.isMobile ? 12 : 14,
            fontFamily: "'JetBrains Mono', monospace",
            cursorBlink,
            disableStdin,
            cols: this.cols,
            rows: this.rows,
        });

        if (this.mode === "mainTerminal") {
            this.mainTerminalConfig();
        } else if (this.mode === "interactive") {
            this.interactiveTerminalConfig();
        }

        //this.terminal.loadAddon(new WebLinksAddon());

        // Bind to a div
        this.terminal.open(this.$refs.terminal);
        if (this.mode !== "displayOnly") {
            this.terminal.focus();
        }

        // Fit the terminal width to the div container size before writing initial buffer.
        this.updateTerminalSize();
        this.$nextTick(() => {
            this.fitTerminal();
        });

        if (typeof ResizeObserver !== "undefined" && this.$refs.terminal) {
            this.resizeObserver = new ResizeObserver(() => {
                this.fitTerminal();
            });
            this.resizeObserver.observe(this.$refs.terminal);
        }

        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                this.fitTerminal();
            });
        }

        // Add right-click context menu handler for paste
        this.$refs.terminal.addEventListener("contextmenu", this.handleContextMenu);

        // Enable touch scrolling for mobile viewports
        this.$refs.terminal.addEventListener("touchstart", this.handleTouchStart, { passive: true });
        this.$refs.terminal.addEventListener("touchmove", this.handleTouchMove, { passive: false });
        this.$refs.terminal.addEventListener("touchend", this.handleTouchEnd, { passive: true });
        this.$refs.terminal.addEventListener("touchcancel", this.handleTouchEnd, { passive: true });

        // Add selection handler for copy to clipboard
        this.terminal.onSelectionChange(() => {
            this.handleSelection();
        });

        // Notify parent component when data is received
        this.terminal.onCursorMove(() => {
            console.debug("onData triggered");
            if (this.first) {
                this.$emit("has-data");
                this.first = false;
            }
        });

        this.bind();

        // Create a new Terminal
        if (this.mode === "mainTerminal") {
            this.$root.emitAgent(this.endpoint, "mainTerminal", this.name, (res) => {
                if (!res.ok) {
                    this.$root.toastRes(res);
                }
            });
        } else if (this.mode === "interactive") {
            console.debug("Create Interactive terminal:", this.name);
            this.$root.emitAgent(this.endpoint, "interactiveTerminal", this.stackName, this.serviceName, this.shell, (res) => {
                if (!res.ok) {
                    this.$root.toastRes(res);
                }
            });
        }
    },

    unmounted() {
        window.removeEventListener("resize", this.onResizeEvent); // Remove the resize event listener from the window object.
        if (this.resizeObserver) {
            this.resizeObserver.disconnect();
            this.resizeObserver = null;
        }
        this.$root.unbindTerminal(this.name);
        this.terminal.dispose();
        this.terminal = null;
        this.$refs.terminal?.removeEventListener("contextmenu", this.handleContextMenu);
        this.$refs.terminal?.removeEventListener("touchstart", this.handleTouchStart);
        this.$refs.terminal?.removeEventListener("touchmove", this.handleTouchMove);
        this.$refs.terminal?.removeEventListener("touchend", this.handleTouchEnd);
        this.$refs.terminal?.removeEventListener("touchcancel", this.handleTouchEnd);
    },

    methods: {
        bind(endpoint, name) {
            // Workaround: normally this.name should be set, but it is not sometimes, so we use the parameter, but eventually this.name and name must be the same name
            if (name) {
                this.$root.unbindTerminal(name);
                this.$root.bindTerminal(endpoint, name, this.terminal);
                console.debug("Terminal bound via parameter: " + name);
            } else if (this.name) {
                this.$root.unbindTerminal(this.name);
                this.$root.bindTerminal(this.endpoint, this.name, this.terminal);
                console.debug("Terminal bound: " + this.name);
            } else {
                console.debug("Terminal name not set");
            }
        },

        removeInput() {
            const textAfterCursorLength = this.terminalInputBuffer.length - this.cursorPosition;
            const spaces = " ".repeat(textAfterCursorLength);
            const backspaceCount = this.terminalInputBuffer.length;
            const backspaces = "\b \b".repeat(backspaceCount);
            this.cursorPosition = 0;
            this.terminal.write(spaces + backspaces);
            this.terminalInputBuffer = "";
        },

        clearCurrentLine() {
            // Move cursor to the beginning of the input and clear it
            const backspaces = "\b".repeat(this.cursorPosition);
            const spaces = " ".repeat(this.terminalInputBuffer.length);
            const moreBackspaces = "\b".repeat(this.terminalInputBuffer.length);
            this.terminal.write(backspaces + spaces + moreBackspaces);
        },

        mainTerminalConfig() {
            this.terminal.onData((data) => {
                if (data === "\r") {
                    // Return if no input
                    if (this.terminalInputBuffer.length === 0) {
                        return;
                    }

                    const buffer = this.terminalInputBuffer;

                    // Remove the input from the terminal
                    this.removeInput();

                    this.$root.emitAgent(this.endpoint, "terminalInput", this.name, buffer + data, (err) => {
                        if (err && err.msg) {
                            this.$root.toastError(err.msg);
                        }
                    });
                } else if (data === "\u007F") {      // Backspace
                    if (this.cursorPosition > 0) {
                        // Remove character to the left of cursor
                        const beforeCursor = this.terminalInputBuffer.slice(0, this.cursorPosition - 1);
                        const afterCursor = this.terminalInputBuffer.slice(this.cursorPosition);
                        this.terminalInputBuffer = beforeCursor + afterCursor;
                        this.cursorPosition--;

                        // Redraw the line
                        this.terminal.write("\b" + afterCursor + " \b".repeat(afterCursor.length + 1));
                    }
                } else if (data === "\u001B\u005B\u0033\u007E") { // Delete key
                    if (this.cursorPosition < this.terminalInputBuffer.length) {
                        // Remove character to the right of cursor
                        const beforeCursor = this.terminalInputBuffer.slice(0, this.cursorPosition);
                        const afterCursor = this.terminalInputBuffer.slice(this.cursorPosition + 1);
                        this.terminalInputBuffer = beforeCursor + afterCursor;

                        // Redraw the line from cursor position
                        this.terminal.write(afterCursor + " \b".repeat(afterCursor.length + 1));
                    }
                } else if (data === "\u001B\u005B\u0041" || data === "\u001B\u005B\u0042") {      // UP OR DOWN
                    // Do nothing
                } else if (data === "\u001B\u005B\u0043") {      // RIGHT
                    if (this.cursorPosition < this.terminalInputBuffer.length) {
                        this.terminal.write(this.terminalInputBuffer[this.cursorPosition]);
                        this.cursorPosition++;
                    }
                } else if (data === "\u001B\u005B\u0044") {      // LEFT
                    if (this.cursorPosition > 0) {
                        this.terminal.write("\b");
                        this.cursorPosition--;
                    }
                } else if (data === "\u0003") {      // Ctrl + C
                    console.debug("Ctrl + C");
                    this.$root.emitAgent(this.endpoint, "terminalInput", this.name, data);
                    this.removeInput();
                } else if (data === "\u0016") {      // Ctrl + V
                    this.handlePaste();
                } else if (data === "\u0009" || data.startsWith("\u001B")) {      // TAB or other special keys
                    // Do nothing
                } else {
                    const sanitized = data.replace(/[\r\n]/g, "");
                    if (!sanitized) {
                        return;
                    }
                    const textBeforeCursor = this.terminalInputBuffer.slice(0, this.cursorPosition);
                    const textAfterCursor = this.terminalInputBuffer.slice(this.cursorPosition);
                    this.terminalInputBuffer = textBeforeCursor + sanitized + textAfterCursor;
                    this.terminal.write(sanitized + textAfterCursor + "\b".repeat(textAfterCursor.length));
                    this.cursorPosition += sanitized.length;
                }
            });
        },

        interactiveTerminalConfig() {
            this.terminal.onData((data) => {
                if (data === "\u0016") {
                    this.handlePaste();
                    return;
                }

                this.$root.emitAgent(this.endpoint, "terminalInput", this.name, data, (res) => {
                    if (res && !res.ok) {
                        this.$root.toastRes(res);
                    }
                });
            });
        },

        /**
         * Update the terminal size to fit the container size.
         *
         * If the terminalFitAddOn is not created, creates it, loads it and then fits the terminal to the appropriate size.
         * It then addes an event listener to the window object to listen for resize events and calls the fit method of the terminalFitAddOn.
         */
        updateTerminalSize() {
            if (!Object.hasOwn(this, "terminalFitAddOn")) {
                this.terminalFitAddOn = new FitAddon();
                this.terminal.loadAddon(this.terminalFitAddOn);
                window.addEventListener("resize", this.onResizeEvent);
            }
            this.fitTerminal();
        },
        /**
         * Fit xterm dimensions to container and notify backend if size changed.
         * @returns {void}
         */
        fitTerminal() {
            if (!this.terminal || !this.terminalFitAddOn || !this.$refs.terminal) {
                return;
            }
            if (this.$refs.terminal.clientWidth === 0 || this.$refs.terminal.clientHeight === 0) {
                return;
            }
            this.terminalFitAddOn.fit();
            let rows = this.terminal.rows;
            let cols = this.terminal.cols;
            if (rows !== this.lastRows || cols !== this.lastCols) {
                this.lastRows = rows;
                this.lastCols = cols;
                if (this.name) {
                    this.$root.emitAgent(this.endpoint, "terminalResize", this.name, rows, cols);
                }
            }
        },
        /**
         * Handles the resize event of the terminal component.
         */
        onResizeEvent() {
            this.fitTerminal();
        },

        /**
         * Handle clipboard paste operation
         */
        async handlePaste() {
            try {
                const text = await navigator.clipboard.readText();
                if (text) {
                    this.pasteText(text);
                }
            } catch (error) {
                console.error("Failed to read from clipboard:", error);
            }
        },

        /**
         * Paste text into the terminal based on current mode
         */
        pasteText(text) {
            if (this.mode === "mainTerminal") {
                // For main terminal, insert text at current cursor position
                const beforeCursor = this.terminalInputBuffer.slice(0, this.cursorPosition);
                const afterCursor = this.terminalInputBuffer.slice(this.cursorPosition);

                // Update the buffer with inserted text
                this.terminalInputBuffer = beforeCursor + text + afterCursor;

                // Clear the current line and rewrite it
                this.clearCurrentLine();
                this.terminal.write(this.terminalInputBuffer);

                // Move cursor to the correct position (after the pasted text)
                this.cursorPosition += text.length;
                const backspaces = "\b".repeat(afterCursor.length);
                this.terminal.write(backspaces);

            } else if (this.mode === "interactive") {
                // For interactive terminal, send directly to server
                this.$root.emitAgent(this.endpoint, "terminalInput", this.name, text, (res) => {
                    if (!res.ok) {
                        this.$root.toastRes(res);
                    }
                });
            }
        },

        /**
         * Handle right-click context menu for paste operation
         */
        handleContextMenu(event) {
            // Prevent default context menu
            event.preventDefault();

            // Only handle paste for modes that support input
            if (this.mode === "mainTerminal" || this.mode === "interactive") {
                this.handlePaste();
            }
        },

        /**
         * Handle text selection in terminal - copy to clipboard
         */
        handleSelection() {
            const selectedText = this.terminal.getSelection();
            if (selectedText && selectedText.length > 0) {
                this.copyToClipboard(selectedText);
            }
        },

        /**
         * Copy text to clipboard
         */
        async copyToClipboard(text) {
            try {
                await navigator.clipboard.writeText(text);
                console.debug("Text copied to clipboard:", text);
            } catch (error) {
                console.error("Failed to copy to clipboard:", error);
            }
        },

        /**
         * Track initial touch Y position for terminal scrolling on mobile
         * @param {TouchEvent} event Touch event
         * @returns {void}
         */
        handleTouchStart(event) {
            if (event.touches.length !== 1) {
                this.touchLastY = null;
                return;
            }
            this.touchLastY = event.touches[0].clientY;
            this.touchScrollAccumulator = 0;
        },

        /**
         * Scroll xterm buffer vertically on touch drag
         * @param {TouchEvent} event Touch event
         * @returns {void}
         */
        handleTouchMove(event) {
            if (event.touches.length !== 1 || this.touchLastY === null || !this.terminal) {
                return;
            }

            const currentY = event.touches[0].clientY;
            const deltaY = this.touchLastY - currentY;
            this.touchLastY = currentY;

            const buf = this.terminal.buffer.active;
            if (!buf || buf.baseY <= 0) {
                return;
            }

            const atTop = buf.viewportY <= 0 && deltaY < 0;
            const atBottom = buf.viewportY >= buf.baseY && deltaY > 0;
            if (atTop || atBottom) {
                return;
            }

            event.preventDefault();

            const el = this.$refs.terminal;
            const rowHeight = Math.max(12, (el ? el.clientHeight : 240) / Math.max(1, this.terminal.rows));
            this.touchScrollAccumulator += deltaY;

            const lines = Math.trunc(this.touchScrollAccumulator / rowHeight);
            if (lines !== 0) {
                this.terminal.scrollLines(lines);
                this.touchScrollAccumulator -= lines * rowHeight;
            }
        },

        /**
         * Reset touch scroll tracking state
         * @returns {void}
         */
        handleTouchEnd() {
            this.touchLastY = null;
            this.touchScrollAccumulator = 0;
        },
    }
};
</script>

<style scoped lang="scss">
.terminal-wrapper {
    overflow: hidden;
    max-width: 100%;
}

.main-terminal {
    width: 100%;
    height: 100%;
    overflow: hidden;
}
</style>

<style lang="scss">
.terminal {
    background-color: black !important;
    height: 100%;
    max-width: 100%;
}

.display-only .xterm-helper-textarea {
    display: none;
}
</style>
