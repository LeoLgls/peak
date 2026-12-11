import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleProp, View, ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';
import { Act, BasemapId, LL, LiveLocation } from './types';

export type MapPoint = {
  id: string;
  lat: number;
  lon: number;
  c: string;
  sel: boolean;
  label?: string;
  act?: Act;
};

export type MapData = {
  pts: MapPoint[];
  segments: LL[][] | null;
  waypoints?: LL[];
  tappedPoint?: LL | null;
  basemap?: BasemapId;
  fit?: boolean;
  fitKey?: string;
  fitPtsKey?: number;
  compact?: boolean;
  scaleTop?: number;
  view?: LL;
  zoom?: number;
  viewKey?: string | number;
  showSlopes?: boolean;
  showTrails?: boolean;
  routeMode?: boolean;
};

export type MapUserPayload = {
  loc: LiveLocation | null;
  heading: number | null;
  track: LL[];
  follow: boolean;
  rotateWithHeading: boolean;
  lockPan: boolean;
  centerNonce: number;
};

const LEAFLET_HTML = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body {
    height: 100%; width: 100%; margin: 0; padding: 0;
    overflow: hidden;
    background: #e6eee9;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    -webkit-tap-highlight-color: transparent;
  }
  #viewport {
    position: relative;
    width: 100%; height: 100%;
    overflow: hidden;
  }
  /* Oversized centered wrapper so rotating 360deg never exposes empty corners */
  #rotator {
    position: absolute;
    width: 150vmax; height: 150vmax;
    left: 50%; top: 50%;
    transform: translate(-50%, -50%) rotate(0deg);
    transition: transform 0.25s linear;
    will-change: transform;
    --counter-rot: 0deg;
  }
  #map {
    width: 100%; height: 100%;
    background: #e6eee9;
  }
  /* Keep scale bar anchored cleanly inside the visible viewport (not rotating) */
  #scale-host {
    position: absolute;
    top: 10px; left: 10px;
    z-index: 950;
    pointer-events: none;
  }
  #scale-pill {
    display: inline-block;
    border: 2px solid rgba(15,23,42,0.7);
    border-top: none;
    background: rgba(255,255,255,0.88);
    padding: 1px 6px 2px;
    border-radius: 0 0 5px 5px;
    font-size: 11px;
    font-weight: 700;
    color: #0f172a;
    text-align: center;
  }

  /* Big, unmistakable, finger-friendly hike markers (counter-rotated to stay upright!) */
  .hike-pin-wrap {
    display: flex; flex-direction: column; align-items: center;
    cursor: pointer; pointer-events: auto;
    transform: rotate(var(--counter-rot, 0deg));
    transition: transform 0.25s linear;
  }
  .hike-pin {
    width: 34px; height: 34px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 16px;
    border: 3px solid #ffffff;
    box-shadow: 0 3px 10px rgba(15,23,42,0.34);
    transition: transform 0.15s ease;
    box-sizing: border-box;
  }
  .hike-pin.sel {
    width: 42px; height: 42px; font-size: 19px;
    border: 3px solid #14532d;
    box-shadow: 0 0 0 5px rgba(21,128,61,0.28), 0 4px 14px rgba(15,23,42,0.42);
    transform: scale(1.06);
  }
  .hike-label {
    margin-top: 3px;
    background: rgba(255,255,255,0.95);
    color: #0f172a;
    font-size: 11px; font-weight: 700;
    padding: 2px 7px; border-radius: 999px;
    white-space: nowrap; max-width: 150px;
    overflow: hidden; text-overflow: ellipsis;
    box-shadow: 0 2px 6px rgba(15,23,42,0.2);
    border: 1px solid rgba(15,23,42,0.08);
  }
  .hike-label.sel {
    background: #14532d; color: #ffffff; border-color: #14532d;
  }

  /* Live GPS user dot */
  .peak-dot {
    width: 16px; height: 16px; border-radius: 50%;
    background: #2563eb; border: 3px solid #ffffff;
    box-shadow: 0 0 0 5px rgba(37,99,235,0.28), 0 2px 6px rgba(0,0,0,0.35);
    box-sizing: border-box;
  }
  .peak-heading {
    width: 48px; height: 48px; pointer-events: none;
    display: flex; align-items: center; justify-content: center;
  }
  .peak-pin {
    width: 26px; height: 26px; border-radius: 50%;
    color: #fff; font-weight: 800; font-size: 12px;
    display: flex; align-items: center; justify-content: center;
    border: 2.5px solid #fff; box-shadow: 0 2px 8px rgba(0,0,0,0.35);
    transform: rotate(var(--counter-rot, 0deg));
    transition: transform 0.25s linear;
  }
  .tap-pin {
    width: 20px; height: 20px; border-radius: 50%;
    background: #0284c7; border: 3px solid #ffffff;
    box-shadow: 0 0 0 5px rgba(2,132,199,0.28), 0 2px 8px rgba(0,0,0,0.3);
  }

  /* Clean numbered cluster bubble when zoomed out (France / regional scale) */
  .cluster-pin {
    border-radius: 50%;
    background: #14532d;
    color: #ffffff;
    font-weight: 800;
    display: flex; align-items: center; justify-content: center;
    border: 3px solid #ffffff;
    box-shadow: 0 0 0 6px rgba(21,128,61,0.24), 0 4px 12px rgba(15,23,42,0.32);
    cursor: pointer;
    box-sizing: border-box;
    transform: rotate(var(--counter-rot, 0deg));
    transition: transform 0.25s linear;
  }
</style>
</head>
<body>
<div id="viewport">
  <div id="rotator"><div id="map"></div></div>
  <div id="scale-host"><div id="scale-pill">1 km</div></div>
</div>
<script src="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
(function() {
  function postMsg(obj) {
    var msg = JSON.stringify(obj);
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(msg);
    } else if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, '*');
    }
  }

  function escapeHtml(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function initMap() {
    if (typeof L === 'undefined') {
      document.getElementById('map').innerHTML =
        '<div style="padding:24px;color:#475569;font-size:14px;line-height:1.5;"><b>Carte indisponible hors connexion.</b><br/>Connectez-vous à internet pour afficher le fond cartographique IGN.</div>';
      return;
    }

    function ignWmts(layer, format, maxNativeZoom, opts) {
      var url = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0'
        + '&LAYER=' + layer + '&STYLE=normal&FORMAT=' + format
        + '&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';
      return L.tileLayer(url, Object.assign({
        maxNativeZoom: maxNativeZoom,
        maxZoom: 19,
        attribution: '© IGN'
      }, opts || {}));
    }

    var basemaps = {
      ign: ignWmts('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'image/png', 18),
      topo: L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
        maxNativeZoom: 17, maxZoom: 19, attribution: '© OpenTopoMap'
      }),
      satellite: ignWmts('ORTHOIMAGERY.ORTHOPHOTOS', 'image/jpeg', 19),
      osm: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxNativeZoom: 19, maxZoom: 19, attribution: '© OpenStreetMap'
      })
    };

    var slopesLayer = ignWmts('GEOGRAPHICALGRIDSYSTEMS.SLOPES.MOUNTAIN', 'image/png', 16, { opacity: 0.62 });
    var trailsLayer = L.tileLayer('https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png', {
      maxNativeZoom: 18, maxZoom: 19, opacity: 0.85, attribution: '© Waymarked Trails'
    });

    var currentBasemapId = 'ign';
    var rotatorEl = document.getElementById('rotator');
    var scaleHostEl = document.getElementById('scale-host');
    var scalePillEl = document.getElementById('scale-pill');
    var currentRot = 0;
    var isRotating = false;

    var map = L.map('map', {
      zoomControl: false,
      attributionControl: false,
      tapTolerance: 22,
      layers: [basemaps.ign]
    }).setView([45.36, 5.82], 11);

    function applyRotation(deg) {
      var diff = ((deg - currentRot + 540) % 360) - 180;
      currentRot += diff;
      rotatorEl.style.transform = 'translate(-50%, -50%) rotate(' + currentRot.toFixed(1) + 'deg)';
      rotatorEl.style.setProperty('--counter-rot', (-currentRot).toFixed(1) + 'deg');
    }

    function updateScale() {
      var c = map.getCenter();
      var pt = map.latLngToContainerPoint(c);
      var pt2 = L.point(pt.x + 88, pt.y);
      var meters = map.distance(c, map.containerPointToLatLng(pt2));
      var steps = [10,20,50,100,200,500,1000,2000,5000,10000,20000,50000,100000,200000,500000];
      var chosen = steps[0];
      for (var i = 0; i < steps.length; i++) {
        if (steps[i] <= meters) chosen = steps[i];
      }
      var px = Math.max(36, Math.round((chosen / Math.max(1, meters)) * 88));
      scalePillEl.style.width = px + 'px';
      scalePillEl.textContent = chosen >= 1000 ? (chosen / 1000) + ' km' : chosen + ' m';
    }
    map.on('zoomend moveend', updateScale);
    updateScale();

    // If user manually drags the map while rotated, smoothly restore North-up so panning feels natural
    map.on('dragstart', function() {
      if (isRotating) {
        isRotating = false;
        applyRotation(0);
        postMsg({ type: 'userDragged' });
      }
    });

    var pointsGroup = L.layerGroup().addTo(map);
    var spiderLinesGroup = L.layerGroup().addTo(map);
    var routeGroup = L.layerGroup().addTo(map);
    var waypointGroup = L.layerGroup().addTo(map);
    var tapGroup = L.layerGroup().addTo(map);
    var trackLine = L.polyline([], { color: '#ea580c', weight: 4.5, opacity: 0.95 }).addTo(map);

    var currentPts = [];
    var userDot = null;
    var userAcc = null;
    var userCone = null;
    var lastViewKey = null;
    var lastFitKey = null;
    var lastFitPtsKey = null;
    var lastCenterNonce = -1;

    map.on('click', function(e) {
      postMsg({ type: 'mapClick', lat: +e.latlng.lat.toFixed(6), lon: +e.latlng.lng.toFixed(6) });
    });

    function makePin(text, bg) {
      return L.divIcon({
        className: '',
        iconSize: [26, 26],
        iconAnchor: [13, 13],
        html: '<div class="peak-pin" style="background:' + bg + '">' + text + '</div>'
      });
    }

    function makeHikeIcon(p, showLabel) {
      var ico = p.act === 'via' ? '🧗' : p.act === 'alpi' ? '🏔' : '🥾';
      var selCls = p.sel ? ' sel' : '';
      var shortName = p.label ? p.label.replace(/\\s*\\([^)]*\\)\\s*$/, '') : '';
      var labelHtml = (showLabel || p.sel) && shortName
        ? '<div class="hike-label' + selCls + '">' + escapeHtml(shortName) + '</div>'
        : '';
      return L.divIcon({
        className: '',
        iconSize: [140, 58],
        iconAnchor: [70, 20],
        html: '<div class="hike-pin-wrap">'
          + '<div class="hike-pin' + selCls + '" style="background:' + p.c + '">' + ico + '</div>'
          + labelHtml
          + '</div>'
      });
    }

    /**
     * Two-tier zoom-aware marker rendering:
     * 1) Zoomed out (zoom < 10 — France / Regional scale):
     *    Group nearby markers into clean numbered cluster bubbles (tap to zoom in).
     * 2) Zoomed in (zoom >= 10 — Massif / Valley scale):
     *    Show individual hike pins with name pills; if 2+ hikes share the same trailhead
     *    (closer than 44px), fan them cleanly in a ring so every hike is distinctly clickable.
     */
    function renderMarkers() {
      pointsGroup.clearLayers();
      spiderLinesGroup.clearLayers();
      if (!currentPts || !currentPts.length) return;

      var zoom = map.getZoom();
      var isClusterZoom = zoom < 10;
      var showLabel = zoom >= 10;
      var threshold = isClusterZoom ? 54 : 44;

      var projected = currentPts.map(function(p) {
        return { p: p, pt: map.latLngToLayerPoint([p.lat, p.lon]), used: false };
      });

      var clusters = [];
      for (var i = 0; i < projected.length; i++) {
        if (projected[i].used) continue;
        projected[i].used = true;
        // Never hide the currently selected hike inside a cluster bubble
        if (isClusterZoom && projected[i].p.sel) {
          clusters.push([projected[i]]);
          continue;
        }
        var group = [projected[i]];
        for (var j = i + 1; j < projected.length; j++) {
          if (projected[j].used) continue;
          if (isClusterZoom && projected[j].p.sel) continue;
          if (projected[i].pt.distanceTo(projected[j].pt) < threshold) {
            projected[j].used = true;
            group.push(projected[j]);
          }
        }
        clusters.push(group);
      }

      clusters.forEach(function(group) {
        if (group.length === 1) {
          var item = group[0];
          var marker = L.marker([item.p.lat, item.p.lon], {
            icon: makeHikeIcon(item.p, showLabel),
            zIndexOffset: item.p.sel ? 800 : 200
          });
          marker.on('click', function(ev) {
            L.DomEvent.stopPropagation(ev);
            postMsg({ type: 'pick', id: item.p.id });
          });
          marker.addTo(pointsGroup);
          return;
        }

        // Compute average pixel center for the group
        var cx = 0, cy = 0;
        group.forEach(function(g) { cx += g.pt.x; cy += g.pt.y; });
        cx /= group.length;
        cy /= group.length;
        var anchorLatLng = map.layerPointToLatLng(L.point(cx, cy));

        // ZOOMED OUT (France / regional scale) -> clean numbered cluster bubble
        if (isClusterZoom) {
          var count = group.length;
          var sz = count >= 12 ? 46 : count >= 5 ? 40 : 34;
          var fontSz = count >= 12 ? 15 : 13;
          var clusterIcon = L.divIcon({
            className: '',
            iconSize: [sz, sz],
            iconAnchor: [sz / 2, sz / 2],
            html: '<div class="cluster-pin" style="width:' + sz + 'px;height:' + sz + 'px;font-size:' + fontSz + 'px">' + count + '</div>'
          });
          var cm = L.marker(anchorLatLng, { icon: clusterIcon, zIndexOffset: 300 });
          cm.on('click', function(ev) {
            L.DomEvent.stopPropagation(ev);
            var latLngs = group.map(function(g) { return [g.p.lat, g.p.lon]; });
            var b = L.latLngBounds(latLngs);
            if (b.isValid() && b.getNorthEast().distanceTo(b.getSouthWest()) > 500) {
              map.fitBounds(b, { padding: [70, 70], maxZoom: 11, animate: true });
            } else {
              map.setView(anchorLatLng, Math.max(11, zoom + 3), { animate: true });
            }
          });
          cm.addTo(pointsGroup);
          return;
        }

        // ZOOMED IN (Massif / valley scale) -> clean spiderfy ring so overlapping trailheads stay 100% distinct
        L.circleMarker(anchorLatLng, {
          radius: 4, color: '#0f172a', weight: 1.5, fillColor: '#ffffff', fillOpacity: 1, interactive: false
        }).addTo(spiderLinesGroup);

        var radius = Math.min(54, 34 + group.length * 4);
        group.forEach(function(g, idx) {
          var angle = (2 * Math.PI * idx) / group.length - Math.PI / 2;
          var offsetPt = L.point(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
          var dispLatLng = map.layerPointToLatLng(offsetPt);

          L.polyline([[g.p.lat, g.p.lon], dispLatLng], {
            color: '#14532d', weight: 1.8, opacity: 0.55, dashArray: '3 3', interactive: false
          }).addTo(spiderLinesGroup);

          var marker = L.marker(dispLatLng, {
            icon: makeHikeIcon(g.p, showLabel),
            zIndexOffset: g.p.sel ? 850 : 250 + idx
          });
          marker.on('click', function(ev) {
            L.DomEvent.stopPropagation(ev);
            postMsg({ type: 'pick', id: g.p.id });
          });
          marker.addTo(pointsGroup);
        });
      });
    }

    map.on('zoomend', renderMarkers);

    function makeHeadingIcon(deg) {
      return L.divIcon({
        className: '',
        iconSize: [48, 48],
        iconAnchor: [24, 24],
        html: '<div class="peak-heading" style="transform:rotate(' + deg + 'deg)">'
          + '<svg width="48" height="48" viewBox="0 0 48 48">'
          + '<path d="M24 2 L35 24 L24 20 L13 24 Z" fill="rgba(37,99,235,0.42)" />'
          + '</svg></div>'
      });
    }

    window.setMapData = function(d) {
      // Position viewport-anchored scale bar cleanly
      if (scaleHostEl) {
        scaleHostEl.style.top = (typeof d.scaleTop === 'number' ? d.scaleTop : 10) + 'px';
        scaleHostEl.style.left = '10px';
      }

      // Switch basemap cleanly
      var wantedBase = d.basemap && basemaps[d.basemap] ? d.basemap : 'ign';
      if (wantedBase !== currentBasemapId) {
        if (map.hasLayer(basemaps[currentBasemapId])) map.removeLayer(basemaps[currentBasemapId]);
        basemaps[wantedBase].addTo(map);
        basemaps[wantedBase].bringToBack();
        currentBasemapId = wantedBase;
      }

      // Sync overlays
      if (typeof d.showSlopes === 'boolean') {
        if (d.showSlopes && !map.hasLayer(slopesLayer)) slopesLayer.addTo(map);
        else if (!d.showSlopes && map.hasLayer(slopesLayer)) map.removeLayer(slopesLayer);
      }
      if (typeof d.showTrails === 'boolean') {
        if (d.showTrails && !map.hasLayer(trailsLayer)) trailsLayer.addTo(map);
        else if (!d.showTrails && map.hasLayer(trailsLayer)) map.removeLayer(trailsLayer);
      }

      function fitToBounds(targetBounds, maxZ) {
        if (!targetBounds || !targetBounds.isValid()) return;
        map.invalidateSize(false);
        var vp = document.getElementById('viewport');
        var vw = vp ? vp.clientWidth : 360;
        var vh = vp ? vp.clientHeight : 600;
        var sz = map.getSize();
        var extraX = Math.max(0, Math.round((sz.x - vw) / 2));
        var extraY = Math.max(0, Math.round((sz.y - vh) / 2));
        if (d.compact || vh < 360) {
          map.fitBounds(targetBounds, {
            paddingTopLeft: [extraX + 24, extraY + 24],
            paddingBottomRight: [extraX + 24, extraY + 24],
            maxZoom: maxZ || 15,
            animate: false
          });
        } else {
          var padTop = Math.min(145, Math.round(vh * 0.24));
          var padBot = Math.min(185, Math.round(vh * 0.27));
          map.fitBounds(targetBounds, {
            paddingTopLeft: [extraX + 46, extraY + padTop],
            paddingBottomRight: [extraX + 74, extraY + padBot],
            maxZoom: maxZ || 15,
            animate: false
          });
        }
        updateScale();
      }

      // Fit camera precisely to contain all points of the chosen massif / filter
      if (typeof d.fitPtsKey === 'number' && d.fitPtsKey !== lastFitPtsKey && d.pts && d.pts.length > 0 && !(d.fit && d.segments && d.segments.length)) {
        lastFitPtsKey = d.fitPtsKey;
        var ptsBounds = L.latLngBounds(d.pts.map(function(p) { return [p.lat, p.lon]; }));
        if (d.pts.length === 1) {
          map.setView([d.pts[0].lat, d.pts[0].lon], 12, { animate: false });
          updateScale();
        } else {
          fitToBounds(ptsBounds, 12);
        }
      } else if (d.view && d.viewKey !== undefined && d.viewKey !== null && d.viewKey !== lastViewKey) {
        // Explicit fallback view when no points are available
        lastViewKey = d.viewKey;
        map.setView(d.view, d.zoom || 12, { animate: false });
        updateScale();
      }

      // Render large clickable hike markers with zoom-aware cluster / anti-overlap spiderfy
      currentPts = d.pts || [];
      renderMarkers();

      // Render route polyline with halo + Start (D) & End (A) markers
      routeGroup.clearLayers();
      var bounds = null;
      if (d.segments && d.segments.length) {
        d.segments.forEach(function(seg) {
          if (!seg || seg.length < 2) return;
          L.polyline(seg, { color: '#ffffff', weight: 8, opacity: 0.9, lineCap: 'round', lineJoin: 'round' }).addTo(routeGroup);
          var line = L.polyline(seg, { color: '#15803d', weight: 4.5, opacity: 1, lineCap: 'round', lineJoin: 'round' }).addTo(routeGroup);
          var b = line.getBounds();
          bounds = bounds ? bounds.extend(b) : b;
        });

        var firstSeg = d.segments[0];
        var lastSeg = d.segments[d.segments.length - 1];
        if (firstSeg && firstSeg.length) {
          L.marker(firstSeg[0], { icon: makePin('D', '#16a34a'), interactive: false, zIndexOffset: 700 }).addTo(routeGroup);
        }
        if (lastSeg && lastSeg.length) {
          L.marker(lastSeg[lastSeg.length - 1], { icon: makePin('A', '#dc2626'), interactive: false, zIndexOffset: 700 }).addTo(routeGroup);
        }

        if (d.fit && bounds && bounds.isValid() && (!d.fitKey || d.fitKey !== lastFitKey)) {
          lastFitKey = d.fitKey || null;
          var doFit = function() {
            fitToBounds(bounds, 15);
            renderMarkers();
          };
          doFit();
          setTimeout(doFit, 150);
        }
      } else {
        lastFitKey = null;
      }

      // Render custom route waypoints
      waypointGroup.clearLayers();
      (d.waypoints || []).forEach(function(wp, idx) {
        L.marker(wp, { icon: makePin(String(idx + 1), '#2563eb'), interactive: false, zIndexOffset: 850 }).addTo(waypointGroup);
      });

      // Render temporary tapped-point marker
      tapGroup.clearLayers();
      if (d.tappedPoint && d.tappedPoint.length === 2) {
        L.marker(d.tappedPoint, {
          icon: L.divIcon({ className: '', iconSize: [20, 20], iconAnchor: [10, 10], html: '<div class="tap-pin"></div>' }),
          interactive: false,
          zIndexOffset: 840
        }).addTo(tapGroup);
      }
    };

    window.setUserPos = function(u) {
      trackLine.setLatLngs(u.track || []);

      // Lock map panning while live recording is active; unlock freely when paused or idle
      if (u.lockPan) {
        if (map.dragging.enabled()) map.dragging.disable();
      } else {
        if (!map.dragging.enabled()) map.dragging.enable();
      }

      // Smooth heading-up rotation when Compass / Cap mode is active
      if (u.rotateWithHeading && typeof u.heading === 'number') {
        isRotating = true;
        applyRotation(-u.heading);
      } else {
        isRotating = false;
        applyRotation(0);
      }

      if (u.loc) {
        var ll = [u.loc.lat, u.loc.lon];
        var acc = Math.min(Math.max(u.loc.accuracy || 15, 5), 250);

        if (!userAcc) {
          userAcc = L.circle(ll, {
            radius: acc, color: '#2563eb', weight: 1,
            fillColor: '#2563eb', fillOpacity: 0.14, interactive: false
          }).addTo(map);
        } else {
          userAcc.setLatLng(ll).setRadius(acc);
        }

        if (typeof u.heading === 'number') {
          if (!userCone) {
            userCone = L.marker(ll, { icon: makeHeadingIcon(u.heading), interactive: false, zIndexOffset: 900 }).addTo(map);
          } else {
            userCone.setLatLng(ll).setIcon(makeHeadingIcon(u.heading));
          }
        } else if (userCone) {
          map.removeLayer(userCone);
          userCone = null;
        }

        if (!userDot) {
          userDot = L.marker(ll, {
            icon: L.divIcon({ className: '', iconSize: [16, 16], iconAnchor: [8, 8], html: '<div class="peak-dot"></div>' }),
            interactive: false, zIndexOffset: 1000
          }).addTo(map);
        } else {
          userDot.setLatLng(ll);
        }

        if (u.centerNonce !== lastCenterNonce) {
          lastCenterNonce = u.centerNonce;
          map.setView(ll, Math.max(map.getZoom(), 14), { animate: true });
        } else if (u.follow) {
          map.panTo(ll, { animate: true });
        }
      }
    };

    window.zoomStep = function(delta) {
      map.setZoom(map.getZoom() + delta);
    };

    window.addEventListener('message', function(ev) {
      try {
        var msg = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (msg && msg.cmd === 'setMapData') window.setMapData(msg.payload);
        if (msg && msg.cmd === 'setUserPos') window.setUserPos(msg.payload);
        if (msg && msg.cmd === 'zoomStep') window.zoomStep(msg.delta);
      } catch (e) {}
    });

    postMsg({ type: 'ready' });
  }

  if (document.readyState === 'complete') initMap();
  else window.addEventListener('load', initMap);
})();
</script>
</body>
</html>`;

type Props = {
  data: MapData;
  user: MapUserPayload;
  onPick?: (id: string) => void;
  onMapClick?: (lat: number, lon: number) => void;
  onUserDragged?: () => void;
  height?: number;
  style?: StyleProp<ViewStyle>;
};

export default function MapWeb({
  data,
  user,
  onPick,
  onMapClick,
  onUserDragged,
  height = 360,
  style,
}: Props) {
  const webViewRef = useRef<any>(null);
  const iframeRef = useRef<any>(null);
  const [ready, setReady] = useState(false);

  const onPickRef = useRef(onPick);
  const onMapClickRef = useRef(onMapClick);
  const onUserDraggedRef = useRef(onUserDragged);
  onPickRef.current = onPick;
  onMapClickRef.current = onMapClick;
  onUserDraggedRef.current = onUserDragged;

  const dataJson = JSON.stringify(data);
  const userJson = JSON.stringify(user);

  const handleIncoming = (raw: string) => {
    try {
      const m = JSON.parse(raw);
      if (m.type === 'ready') setReady(true);
      else if (m.type === 'pick' && m.id && onPickRef.current) onPickRef.current(m.id);
      else if (m.type === 'mapClick' && typeof m.lat === 'number' && onMapClickRef.current) {
        onMapClickRef.current(m.lat, m.lon);
      } else if (m.type === 'userDragged' && onUserDraggedRef.current) {
        onUserDraggedRef.current();
      }
    } catch {}
  };

  useEffect(() => {
    if (!ready) return;
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ cmd: 'setMapData', payload: JSON.parse(dataJson) }),
        '*'
      );
    } else {
      webViewRef.current?.injectJavaScript(`window.setMapData(${dataJson});true;`);
    }
  }, [ready, dataJson]);

  useEffect(() => {
    if (!ready) return;
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ cmd: 'setUserPos', payload: JSON.parse(userJson) }),
        '*'
      );
    } else {
      webViewRef.current?.injectJavaScript(`window.setUserPos(${userJson});true;`);
    }
  }, [ready, userJson]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMsg = (ev: MessageEvent) => {
      if (typeof ev.data === 'string') handleIncoming(ev.data);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  if (Platform.OS === 'web') {
    return (
      <View style={[{ height, borderRadius: 10, overflow: 'hidden', backgroundColor: '#e6eee9' }, style]}>
        {React.createElement('iframe', {
          ref: iframeRef,
          srcDoc: LEAFLET_HTML,
          style: { width: '100%', height: '100%', border: 'none' },
          title: 'Carte interactive Peak',
        })}
      </View>
    );
  }

  return (
    <View style={[{ height, borderRadius: 10, overflow: 'hidden', backgroundColor: '#e6eee9' }, style]}>
      <WebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html: LEAFLET_HTML, baseUrl: 'https://peak.local' }}
        style={{ flex: 1, backgroundColor: '#e6eee9' }}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        onMessage={(e: { nativeEvent: { data: string } }) => handleIncoming(e.nativeEvent.data)}
      />
    </View>
  );
}
