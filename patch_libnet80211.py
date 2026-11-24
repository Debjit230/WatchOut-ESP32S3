Import("env")
import os
import subprocess
import glob
import shutil

# ============================================================
# patch_libnet80211.py
# Weakens ieee80211_raw_frame_sanity_check inside libnet80211.a
# so raw deauth frames (0xC0) can be transmitted via
# esp_wifi_80211_tx(). Runs BEFORE linking.
#
# Verified path on this machine:
#   C:\Users\ghosh\.platformio\packages\
#     framework-arduinoespressif32-esp32s3-libs\lib\libnet80211.a
# ============================================================

HARDCODED_PATH = r"C:\Users\ghosh\.platformio\packages\framework-arduinoespressif32-esp32s3-libs\lib\libnet80211.a"


def find_libnet80211():
    # 1) Hard-coded path from Get-ChildItem output
    if os.path.isfile(HARDCODED_PATH):
        return HARDCODED_PATH

    # 2) Arduino Core 3.x per-chip package
    platform = env.PioPlatform()
    for pkg_name in ("framework-arduinoespressif32-esp32s3-libs",
                     "framework-arduinoespressif32-libs"):
        d = platform.get_package_dir(pkg_name)
        if not d:
            continue
        # try two layouts
        for sub in ("lib", os.path.join("esp32s3", "lib")):
            p = os.path.join(d, sub, "libnet80211.a")
            if os.path.isfile(p):
                return p

    # 3) Arduino Core 2.x layout
    core = platform.get_package_dir("framework-arduinoespressif32")
    if core:
        p = os.path.join(core, "tools", "sdk", "esp32s3", "lib", "libnet80211.a")
        if os.path.isfile(p):
            return p

    # 4) Full recursive fallback (last resort)
    pkgs = os.path.expanduser("~/.platformio/packages")
    for p in glob.glob(os.path.join(pkgs, "framework-arduinoespressif32*",
                                    "**", "libnet80211.a"), recursive=True):
        if "8266" in p:
            continue
        return p

    return None


def find_objcopy():
    platform = env.PioPlatform()
    toolchain = (platform.get_package_dir("toolchain-xtensa-esp-elf")
                 or platform.get_package_dir("toolchain-xtensa-esp32s3")
                 or platform.get_package_dir("toolchain-xtensa-esp32"))

    exe = "xtensa-esp32s3-elf-objcopy.exe" if os.name == "nt" \
          else "xtensa-esp32s3-elf-objcopy"

    if toolchain:
        p = os.path.join(toolchain, "bin", exe)
        if os.path.isfile(p):
            return p
        for p in glob.glob(os.path.join(toolchain, "**", exe), recursive=True):
            return p

    return exe   # rely on PATH


def patch_lib(source, target, env):
    print("[patch] === Deauth library patcher ===")
    lib_path = find_libnet80211()
    if not lib_path:
        print("[patch] ERROR: libnet80211.a not found")
        return

    print(f"[patch] Found: {lib_path}")

    marker = lib_path + ".patched"
    if os.path.isfile(marker):
        print("[patch] Already patched - skipping.")
        return

    objcopy = find_objcopy()
    print(f"[patch] Using objcopy: {objcopy}")

    tmp_out = lib_path + ".tmp"
    cmd = [objcopy,
           "--weaken-symbol=ieee80211_raw_frame_sanity_check",
           lib_path, tmp_out]

    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
    except Exception as e:
        print(f"[patch] ERROR running objcopy: {e}")
        return

    if r.returncode != 0:
        print(f"[patch] ERROR objcopy rc={r.returncode}")
        print(f"[patch] stderr: {r.stderr}")
        if os.path.isfile(tmp_out):
            os.remove(tmp_out)
        return

    backup = lib_path + ".original"
    if not os.path.isfile(backup):
        shutil.copy2(lib_path, backup)

    shutil.move(tmp_out, lib_path)
    open(marker, "w").close()
    print("[patch] Patch successful - symbol is now WEAK.")


# Run BEFORE the linker builds the ELF
env.AddPreAction("$BUILD_DIR/${PROGNAME}.elf", patch_lib)