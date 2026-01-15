import pymeshlab
from pathlib import Path


def build_dense_mesh(
    dense_ply: Path,
    output_mesh: Path,
):
    ms = pymeshlab.MeshSet()
    ms.load_new_mesh(str(dense_ply))

    # Generate normals (needed)
    ms.compute_normal_for_point_clouds()

    # Poisson surface reconstruction
    ms.generate_surface_reconstruction_screened_poisson(
        depth=10
    )

    output_mesh.parent.mkdir(parents=True, exist_ok=True)
    ms.save_current_mesh(str(output_mesh))

    return output_mesh

if __name__ == "__main__":
    build_dense_mesh(
        dense_ply=Path(r"C:\Data\projects\Forensiq\data\jobs\2c57b030-1d82-43e5-96fd-169ee9280dfd\results\dense.ply"),
        output_mesh=Path(r"C:\Data\projects\Forensiq\data\jobs\2c57b030-1d82-43e5-96fd-169ee9280dfd\results\dense_mesh.ply")
    )