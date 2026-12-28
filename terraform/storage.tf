# Separate volume for PostgreSQL, so the data does not live on the node's root disk.
resource "aws_ebs_volume" "postgres_data" {
  availability_zone = aws_subnet.public.availability_zone
  size              = 4
  type              = "gp3"
  encrypted         = true

  tags = { Name = "${var.project_name}-postgres-data" }
}

resource "aws_volume_attachment" "postgres_data" {
  device_name = "/dev/sdf"
  volume_id   = aws_ebs_volume.postgres_data.id
  instance_id = aws_instance.worker[0].id
}
