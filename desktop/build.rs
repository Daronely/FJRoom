fn main() {
    if std::env::var("TARGET").unwrap() != "x86_64-pc-windows-gnu" {
        return;
    }
    for file in ["app.ico", "app.rc", "app.manifest"] {
        println!("cargo:rerun-if-changed={file}");
    }
    let res = std::path::PathBuf::from(std::env::var_os("OUT_DIR").unwrap()).join("app.o");
    assert!(std::process::Command::new("x86_64-w64-mingw32-windres")
        .args(["app.rc", "-O", "coff", "-o"])
        .arg(&res)
        .status()
        .unwrap()
        .success());
    println!("cargo:rustc-link-arg={}", res.display());
}
