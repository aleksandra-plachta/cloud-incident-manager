locals {
  # Ports reachable from outside, and only from allowed_cidr.
  public_ports = {
    ssh = 22
    app = 31020 # NodePort of the frontend Service
  }
}

resource "aws_security_group" "cluster" {
  name        = "${var.project_name}-nodes"
  description = "Kubernetes nodes"
  vpc_id      = aws_vpc.this.id

  tags = { Name = "${var.project_name}-nodes" }
}

resource "aws_vpc_security_group_ingress_rule" "public" {
  for_each = local.public_ports

  security_group_id = aws_security_group.cluster.id
  description       = "${each.key} from the allowed address"
  cidr_ipv4         = var.allowed_cidr
  ip_protocol       = "tcp"
  from_port         = each.value
  to_port           = each.value
}

# Nodes talk to each other freely: API server, kubelet, etcd and the Calico pod network.
resource "aws_vpc_security_group_ingress_rule" "between_nodes" {
  security_group_id            = aws_security_group.cluster.id
  description                  = "All traffic between cluster nodes"
  referenced_security_group_id = aws_security_group.cluster.id
  ip_protocol                  = "-1"
}

# Needed to download packages and container images.
resource "aws_vpc_security_group_egress_rule" "all" {
  security_group_id = aws_security_group.cluster.id
  description       = "Outbound internet access"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}
