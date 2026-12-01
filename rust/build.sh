# builds app/fast.wasm
cd "$(dirname "$0")" && cargo test -q && RUSTFLAGS="-C target-feature=+simd128,+bulk-memory" cargo build --release --target wasm32-unknown-unknown -q && cp target/wasm32-unknown-unknown/release/fast.wasm ../app/fast.wasm && ls -la ../app/fast.wasm
