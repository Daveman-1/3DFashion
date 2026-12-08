# Canonical 3D Human & Garment Asset Pipeline

This document defines the technical contract for 3D human models (Phases 1–2) and 3D garments (Phases 3–5) so assets from Blender, Character Creator, Daz3D, CLO 3D, or Marvelous Designer work reliably in the browser fitting room.

## 1. Human Model Standard (GLB / glTF 2.0)

| Requirement | Specification |
| --- | --- |
| Format | Binary `.glb` (glTF 2.0) |
| Compression | `EXT_meshopt_compression` or `KHR_draco_mesh_compression` + WebP / KTX2 (`KHR_texture_basisu`) |
| Units & Orientation | `1.0 unit = 1.0 meter`, Y-up, facing `+Z`, feet resting cleanly at `Y = 0` |
| Topology | Desktop LOD0 `8k–55k` tris; Mobile LOD1 `4k–20k` tris; articulated 5-finger hands and anatomical feet |
| Rigging | Standardized humanoid skeleton (`Bip01` or compatible 65+ bone rig) |
| Facial Blendshapes | ARKit / FACS morph targets (enables natural blinking and micro-expressions) |
| Body Morph Targets (Phase 2) | Calibrated anatomy-preserving shape keys: `Height`, `Weight`, `Chest`, `Waist`, `Hips`, `ShoulderWidth`, `LegLength` |

## 2. Garment Authoring Standard (Phase 3+)

1. **Pattern & Drape Authoring**: Create tailored patterns, stitch lines, fabric weights, and size grades (`XS`–`XXL`) in **CLO 3D** or **Marvelous Designer** over the canonical base avatar.
2. **Blender Optimization & Rigging**:
   - Retopologize garment mesh to clean quad/tri topology (`8k–25k` tris per garment).
   - Bake high-frequency seam folds and weave into PBR normal, roughness, AO, and sheen maps.
   - Transfer skin weights from the canonical human skeleton so the garment moves seamlessly with skeletal animations.
   - Export body-mask metadata (hidden torso/leg triangles underneath opaque garments) to prevent skin clipping.
3. **Runtime Fitting**: Synchronize garment rig & body-proportion morphs with the active customer avatar and apply secondary spring/cloth motion to hems, collars, and drapes.
