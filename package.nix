# SPDX-License-Identifier: AGPL-3.0-or-later
# Sona Football. Copyright (C) 2026 Carol and Josh (jhdrummer3).
{ lib, stdenv, gjs, gtk3, gobject-introspection, wrapGAppsHook3, gst_all_1, at-spi2-core
, gsettings-desktop-schemas, python3, espeak-ng, procps, nodejs }:

stdenv.mkDerivation {
  pname = "sona-football";
  version = "1.0.0";
  src = lib.fileset.toSource { root = ./.; fileset = lib.fileset.unions [ ./www ./linux ./data ./tests ]; };
  nativeBuildInputs = [ wrapGAppsHook3 gobject-introspection nodejs ];
  buildInputs = [ gjs gtk3 at-spi2-core gsettings-desktop-schemas gst_all_1.gstreamer gst_all_1.gst-plugins-base gst_all_1.gst-plugins-good ];
  dontBuild = true;
  doCheck = true;
  checkPhase = ''
    runHook preCheck
    node tests/test_football.js 8
    runHook postCheck
  '';
  installPhase = ''
    runHook preInstall
    d=$out/share/sona-football
    mkdir -p $d/www $d/linux $out/bin
    cp -r www/lines.js www/world.js www/football.js www/voices www/sfx $d/www/
    cp linux/main.js linux/speak_helper.py linux/app_voices.py $d/linux/
    cat > $out/bin/sona-football <<SH
    #!${stdenv.shell}
    exec ${gjs}/bin/gjs $d/linux/main.js "\$@"
    SH
    chmod +x $out/bin/sona-football
    install -Dm644 data/org.sona.SonaFootball.desktop $out/share/applications/org.sona.SonaFootball.desktop
    install -Dm644 data/org.sona.SonaFootball.svg $out/share/icons/hicolor/scalable/apps/org.sona.SonaFootball.svg
    runHook postInstall
  '';
  preFixup = ''
    gappsWrapperArgs+=(--prefix PATH : ${lib.makeBinPath [ python3 espeak-ng procps ]})
  '';
  meta = {
    description = "Sona Football: American football for blind and sighted players";
    license = lib.licenses.agpl3Plus;
    mainProgram = "sona-football";
    platforms = lib.platforms.linux;
  };
}
